import { env, HttpError, object, text } from "./http.ts";

export class Backend {
  private base = env("SUPABASE_URL").replace(/\/$/, "");
  private key = env("SUPABASE_SERVICE_ROLE_KEY");
  async request(path: string, options: RequestInit = {}): Promise<unknown> {
    const response = await fetch(`${this.base}${path}`, {
      ...options, headers: { apikey: this.key, Authorization: `Bearer ${this.key}`, "Content-Type": "application/json", ...options.headers },
      signal: AbortSignal.timeout(15000), redirect: "error",
    });
    if (!response.ok) throw new HttpError(502, "backend_rejected");
    if (response.status === 204) return null;
    const body = await response.text(); return body ? JSON.parse(body) : null;
  }
  async uploadDocument(userId: string, documentId: string, token: string, bytes: Uint8Array, mimeType: string): Promise<void> {
    const step = await this.documentStep(userId, documentId, token, "upload");
    const path = text(step.object_path, 1024);
    try {
      const response = await fetch(`${this.base}/storage/v1/object/documents/${path.split("/").map(encodeURIComponent).join("/")}`, {
        method: "POST", headers: { apikey: this.key, Authorization: `Bearer ${this.key}`, "Content-Type": mimeType, "x-upsert": "false" },
        body: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, signal: AbortSignal.timeout(20000), redirect: "error",
      });
      await response.body?.cancel();
      if (!response.ok) throw new Error("upload unconfirmed");
      await this.documentStep(userId, documentId, token, "uploaded");
    } catch {
      // A timeout/rejection can follow a committed object. Leave the durable
      // uploading marker intact; no delete, quota charge, or automatic retry.
      throw new HttpError(409, "document_recovery_required");
    }
  }
  async cleanupDocument(userId: string, documentId: string, token: string): Promise<void> {
    const step = await this.documentStep(userId, documentId, token, "cleanup");
    const path = text(step.object_path, 1024);
    try {
      await this.request(`/storage/v1/object/documents/${path.split("/").map(encodeURIComponent).join("/")}`, { method: "DELETE" });
      await this.documentStep(userId, documentId, token, "deleted");
    } catch { throw new HttpError(409, "document_recovery_required"); }
  }
  async findDocument(userId: string, hash: string): Promise<Record<string, unknown> | null> {
    const rows = await this.request(`/rest/v1/documents?user_id=eq.${encodeURIComponent(userId)}&content_hash=eq.${hash}&select=id,object_path,mime_type,size_bytes,content_hash,retention_mode,storage_deleted_at&limit=1`);
    if (!Array.isArray(rows)) throw new HttpError(502, "backend_invalid");
    return rows.length ? object(rows[0]) : null;
  }
  async reserveDocument(userId: string, hash: string, mimeType: string, size: number, retention: string, recover: boolean): Promise<Record<string, unknown>> {
    return object(await this.rpc("reserve_document_ingest", { p_user: userId, p_content_hash: hash, p_mime_type: mimeType, p_size: size, p_retention: retention, p_recover: recover }));
  }
  async documentStep(userId: string, documentId: string, token: string, step: string, hasText = false): Promise<Record<string, unknown>> {
    try {
      return object(await this.rpc("document_ingest_step", { p_user: userId, p_document: documentId, p_token: token, p_step: step, p_text: hasText }));
    } catch { throw new HttpError(409, "document_recovery_required"); }
  }
  async completeDocument(userId: string, documentId: string, token: string, candidate: unknown, adapter: string): Promise<Record<string, unknown>> {
    try {
      return object(await this.rpc("complete_document_ingest", { p_user: userId, p_document: documentId, p_token: token, p_candidate: candidate, p_adapter: adapter }));
    } catch { throw new HttpError(409, "document_recovery_required"); }
  }
  async latestExtraction(userId: string, documentId: string, extractionId?: string): Promise<Record<string, unknown> | null> {
    const marker = extractionId ? `&id=eq.${encodeURIComponent(extractionId)}` : "";
    const rows = await this.request(`/rest/v1/extractions?user_id=eq.${encodeURIComponent(userId)}&document_id=eq.${encodeURIComponent(documentId)}${marker}&select=id,candidate,adapter,requires_confirmation,created_at&order=created_at.desc&limit=1`);
    if (!Array.isArray(rows)) throw new HttpError(502, "backend_invalid");
    return rows.length ? object(rows[0]) : null;
  }
  async user(req: Request): Promise<string> {
    const authorization = req.headers.get("authorization") ?? "";
    if (!/^Bearer [A-Za-z0-9_.-]+$/.test(authorization) || authorization.length > 8192) throw new HttpError(401, "authentication_required");
    const response = await fetch(`${this.base}/auth/v1/user`, {
      headers: { apikey: this.key, Authorization: authorization }, signal: AbortSignal.timeout(10000), redirect: "error",
    });
    if (!response.ok) throw new HttpError(401, "invalid_session");
    return text(object(await response.json()).id, 36);
  }
  async activeUser(req: Request): Promise<string> {
    const id = await this.user(req);
    const rows = await this.rows("profiles", id);
    if (!rows.length || rows[0].deleting) throw new HttpError(409, "account_unavailable");
    return id;
  }
  rpc(name: string, body: Record<string, unknown>) {
    return this.request(`/rest/v1/rpc/${name}`, { method: "POST", body: JSON.stringify(body) });
  }
  async quota(userId: string, kind: "extraction" | "inbound") {
    try { await this.rpc("consume_quota", { p_user: userId, p_kind: kind }); }
    catch { throw new HttpError(429, "quota_or_account_unavailable"); }
  }
  insert(table: string, body: Record<string, unknown>) {
    return this.request(`/rest/v1/${table}`, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(body) });
  }
  inboundExtraction(userId: string, eventId: string, candidate: unknown, adapter: "regex" | "model") {
    return this.request("/rest/v1/extractions?on_conflict=provider_event_id", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
      body: JSON.stringify({
        user_id: userId,
        provider_event_id: eventId,
        candidate,
        adapter,
        candidate_status: "needs_review",
        requires_confirmation: true,
      }),
    });
  }
  async rows(table: string, userId: string): Promise<Record<string, unknown>[]> {
    const field = table === "profiles" ? "id" : "user_id";
    const result: Record<string, unknown>[] = [];
    for (let offset = 0;; offset += 500) {
      const rows = await this.request(`/rest/v1/${table}?${field}=eq.${encodeURIComponent(userId)}&select=*&order=${table === "usage" ? "period,kind" : table === "subscriptions" ? "user_id" : "id"}&offset=${offset}&limit=500`);
      if (!Array.isArray(rows)) throw new HttpError(502, "backend_invalid");
      result.push(...rows.map(object));
      if (rows.length < 500) return result;
    }
  }
  async signedDocument(userId: string, documentId: string): Promise<string> {
    const rows = await this.request(`/rest/v1/documents?id=eq.${documentId}&user_id=eq.${userId}&select=object_path`);
    if (!Array.isArray(rows) || rows.length !== 1) throw new HttpError(404, "document_not_found");
    const path = text(object(rows[0]).object_path, 1024);
    const response = object(await this.request(`/storage/v1/object/sign/documents/${path.split("/").map(encodeURIComponent).join("/")}`, { method: "POST", body: JSON.stringify({ expiresIn: 60 }) }));
    return `${this.base}/storage/v1${text(response.signedURL, 4096)}`;
  }
  async purgeStorage(userId: string): Promise<void> {
    const paths: string[] = [];
    const visit = async (prefix: string, depth = 0) => {
      if (depth > 10) throw new HttpError(409, "storage_purge_required");
      for (let offset = 0;; offset += 100) {
        const rows = await this.request("/storage/v1/object/list/documents", { method: "POST", body: JSON.stringify({ prefix, limit: 100, offset, sortBy: { column: "name", order: "asc" } }) });
        if (!Array.isArray(rows)) throw new HttpError(502, "storage_list_failed");
        for (const value of rows) {
          const row = object(value); const name = text(row.name, 1024);
          if (name.includes("/") || name === "." || name === "..") throw new HttpError(502, "storage_path_invalid");
          const path = `${prefix}/${name}`;
          if (row.id == null) await visit(path, depth + 1); else paths.push(path);
        }
        if (rows.length < 100) break;
      }
    };
    await visit(userId);
    for (let i = 0; i < paths.length; i += 100) {
      await this.request("/storage/v1/object/documents", { method: "DELETE", body: JSON.stringify({ prefixes: paths.slice(i, i + 100) }) });
    }
    // Re-list after purge; auth deletion is blocked if objects remain.
    const remaining = await this.request("/storage/v1/object/list/documents", { method: "POST", body: JSON.stringify({ prefix: userId, limit: 1, offset: 0 }) });
    if (!Array.isArray(remaining) || remaining.length) throw new HttpError(409, "storage_purge_incomplete");
  }
  markDeleting(userId: string) {
    return this.request(`/rest/v1/profiles?id=eq.${userId}`, { method: "PATCH", body: JSON.stringify({ deleting: true }) });
  }
  deleteAuth(userId: string) { return this.request(`/auth/v1/admin/users/${userId}`, { method: "DELETE" }); }
}
