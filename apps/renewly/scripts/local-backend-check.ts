/**
 * Local-only, disposable migration + pgTAP + Auth/PostgREST transport runner.
 * From renewly/ (Deno and Docker must already be installed):
 *   deno run --allow-read --allow-env --allow-run=docker,deno --allow-net scripts/local-backend-check.ts --sql-only
 *   deno run --allow-read --allow-env --allow-run=docker,deno --allow-net scripts/local-backend-check.ts --smoke-only
 *   deno run --allow-read --allow-env --allow-run=docker,deno --allow-net scripts/local-backend-check.ts supabase/tests/candidates.integration.ts
 * Multiple explicit transport paths are supported; no paths means all *.integration.ts.
 * --cloud-ui additionally exports a fresh public-config mobile bundle and runs
 * signed-in browser checks. It requires --allow-write and --allow-run=node.
 *   ... scripts/local-backend-check.ts --preflight-current
 * That last mode is strictly read-only and never applies a migration.
 * SIGINT/SIGTERM and ordinary failures clean up this run's resources in finally.
 * SIGKILL/host crashes cannot run finally; resource labels identify abandoned runs.
 * Secrets exist only in process/container environments and SQL stdin, never files.
 */
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { assertTapPassed, candidateMigration, candidateMigrationPreflightSql, storageBootstrapSql } from "./migration-preflight.ts";

const root = new URL("../", import.meta.url);
const dbContainer = "supabase_db_renewly";
const sourceDatabase = "postgres";
const labelKey = "ai.renewly.local-backend-check";
const decoder = new TextDecoder();
const encoder = new TextEncoder();
const secrets: string[] = [];
const interrupted = new AbortController();

function redact(text: string): string {
  for (const secret of secrets) text = text.replaceAll(secret, "[redacted]");
  return text.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[redacted-jwt]");
}

async function command(args: string[], options: { input?: string; env?: Record<string, string>; timeout?: number; allowFailure?: boolean; cleanup?: boolean; clearEnv?: boolean; cwd?: URL } = {}) {
  if (!options.cleanup) interrupted.signal.throwIfAborted();
  const child = new Deno.Command(args[0], {
    args: args.slice(1), cwd: options.cwd ?? root, env: options.env, clearEnv: options.clearEnv,
    stdin: options.input === undefined ? "null" : "piped", stdout: "piped", stderr: "piped",
  }).spawn();
  let timedOut = false;
  const terminate = () => { try { child.kill("SIGKILL"); } catch { /* Already exited. */ } };
  const timer = setTimeout(() => { timedOut = true; terminate(); }, options.timeout ?? 60_000);
  if (!options.cleanup) interrupted.signal.addEventListener("abort", terminate, { once: true });
  try {
    const outputPromise = child.output();
    if (options.input !== undefined) {
      const writer = child.stdin.getWriter();
      try { await writer.write(encoder.encode(options.input)); await writer.close(); } catch { /* Report process failure below. */ }
    }
    const output = await outputPromise;
    const stdout = decoder.decode(output.stdout);
    const stderr = decoder.decode(output.stderr);
    if (timedOut || (!output.success && !options.allowFailure)) {
      throw new Error(redact(`${args[0]} ${args[1]} failed${timedOut ? " (timeout)" : ""}: ${stdout}\n${stderr}`));
    }
    return { success: output.success, stdout, stderr };
  } finally {
    clearTimeout(timer);
    interrupted.signal.removeEventListener("abort", terminate);
  }
}

async function sql(database: string, input: string, allowFailure = false, cleanup = false, appRole = false) {
  return await command(["docker", "exec", "-i", dbContainer, "psql", "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-U", appRole ? "postgres" : "supabase_admin", "-d", database], { input, allowFailure, cleanup });
}

async function files(directory: string, suffix: string): Promise<string[]> {
  const result: string[] = [];
  for await (const entry of Deno.readDir(new URL(directory, root))) {
    if (entry.isFile && entry.name.endsWith(suffix)) result.push(`${directory}/${entry.name}`);
  }
  return result.sort();
}

function token(secret: string, role: "anon" | "service_role"): string {
  const now = Math.floor(Date.now() / 1000);
  const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" })).replaceAll("=", "");
  const payload = btoa(JSON.stringify({ role, iss: "supabase", iat: now, exp: now + 3600 })).replaceAll("=", "");
  return `${header}.${payload}.${createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url")}`;
}

async function waitFor(url: string, description: string, headers?: HeadersInit): Promise<void> {
  for (let attempt = 0; attempt < 60; attempt++) {
    interrupted.signal.throwIfAborted();
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(1500), redirect: "error" });
      await response.body?.cancel();
      if (response.ok) return;
    } catch { /* Bounded retry while this run's container starts. */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${description} did not become ready within the startup deadline`);
}

async function main(): Promise<void> {
  const args = Deno.args;
  if (args.includes("--preflight-current")) {
    if (args.length !== 1) throw new Error("--preflight-current cannot be combined with other options");
    await sql(sourceDatabase, `BEGIN READ ONLY; ${candidateMigrationPreflightSql()} ROLLBACK;`);
    console.info("Read-only candidate migration preflight passed; current database was not migrated.");
    return;
  }
  const sqlOnly = args.includes("--sql-only");
  const smokeOnly = args.includes("--smoke-only");
  const cloudUi = args.includes("--cloud-ui");
  if (sqlOnly && smokeOnly) throw new Error("choose either --sql-only or --smoke-only");
  if (cloudUi && (sqlOnly || smokeOnly)) throw new Error("--cloud-ui cannot be combined with sql/smoke-only");
  if (args.some((arg) => arg.startsWith("--") && !["--sql-only", "--smoke-only", "--cloud-ui"].includes(arg))) throw new Error("unknown option");
  const explicit = args.filter((arg) => !["--sql-only", "--smoke-only", "--cloud-ui"].includes(arg));
  const transportPaths = explicit.length ? explicit : await files("supabase/tests", ".integration.ts");
  if ((sqlOnly || smokeOnly) && explicit.length) throw new Error("smoke/sql-only modes do not accept transport paths");
  for (const path of transportPaths) {
    if (!/^supabase\/tests\/[a-zA-Z0-9_.-]+\.integration\.ts$/.test(path)) throw new Error("transport path must be a repo-local supabase/tests/*.integration.ts");
    await Deno.stat(new URL(path, root));
  }
  if (!sqlOnly && !smokeOnly && !transportPaths.length) throw new Error("no transport suites found; use --sql-only or --smoke-only explicitly");
  // Never inherit a caller's remote URL or reuse any caller's credentials.
  const envNames = ["TEST_SUPABASE_URL", "TEST_SUPABASE_ANON_KEY", "TEST_SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
  for (const name of envNames) Deno.env.delete(name);

  const migrationPaths = await files("supabase/migrations", ".sql");
  const sqlPaths = await files("supabase/tests", ".sql");
  if (!migrationPaths.length || !sqlPaths.length) throw new Error("migrations and SQL suites are required");
  const inspected = await command(["docker", "inspect", dbContainer, "supabase_auth_renewly", "supabase_rest_renewly"]);
  const containers = JSON.parse(inspected.stdout) as Array<{ Image: string; State: { Running: boolean }; NetworkSettings: { Networks: Record<string, unknown> } }>;
  if (containers.some((container) => !container.State.Running)) throw new Error("existing local DB, Auth and PostgREST must be running");
  const existingNetwork = Object.keys(containers[0].NetworkSettings.Networks).find((network) => network === "supabase_network_renewly");
  if (!existingNetwork) throw new Error("expected local Supabase network is missing");
  const id = randomUUID().replaceAll("-", "");
  const database = `renewly_check_${id}`;
  const authRole = `${database}_auth`;
  const restRole = `${database}_rest`;
  const network = `${database}_network`;
  const authName = `${database}_auth`;
  const restName = `${database}_rest`;
  const password = randomBytes(32).toString("hex");
  const jwtSecret = randomBytes(48).toString("hex");
  const anonKey = token(jwtSecret, "anon");
  const serviceRoleKey = token(jwtSecret, "service_role");
  secrets.push(password, jwtSecret, anonKey, serviceRoleKey);
  let databaseCreated = false;
  const rolesCreated: string[] = [];
  let networkCreated = false;
  const createdContainers: string[] = [];
  let gateway: Deno.HttpServer | undefined;
  let bundleDir: string | undefined;
  const fixtureKey = cloudUi ? randomBytes(32).toString("hex") : "";
  if (fixtureKey) secrets.push(fixtureKey);
  let authOrigin = "";
  let restOrigin = "";
  let cleanupFailed = false;
  const signalHandler = () => interrupted.abort(new Error("local backend check interrupted"));
  Deno.addSignalListener("SIGINT", signalHandler);
  Deno.addSignalListener("SIGTERM", signalHandler);

  async function createContainer(name: string, image: string, port: number, env: Record<string, string>) {
    // Only variable names occur in argv; Docker reads the values from the child environment.
    createdContainers.push(name);
    await command(["docker", "create", "--pull=never", "--name", name, "--label", `${labelKey}=${id}`, "--network", network,
      "--publish", `127.0.0.1::${port}`, ...Object.keys(env).flatMap((key) => ["--env", key]), image], { env });
    // Join only our new container to the DB's network; never modify the existing DB container.
    await command(["docker", "network", "connect", existingNetwork!, name]);
    await command(["docker", "start", name]);
    const binding = JSON.parse((await command(["docker", "inspect", "--format", `{{json (index .NetworkSettings.Ports "${port}/tcp")}}`, name])).stdout) as Array<{ HostIp: string; HostPort: string }>;
    if (binding.length !== 1 || binding[0].HostIp !== "127.0.0.1") throw new Error("container binding must be loopback-only");
    return `http://127.0.0.1:${binding[0].HostPort}`;
  }

  try {
    console.info(`Creating disposable local database ${database}`);
    // Finish the two bounded creation/label steps even when interrupted, so
    // finally always has an acknowledged, labeled database it can remove.
    interrupted.signal.throwIfAborted();
    await sql(sourceDatabase, `CREATE DATABASE ${database} WITH TEMPLATE template0 OWNER postgres;`, false, true);
    databaseCreated = true;
    await sql(sourceDatabase, `COMMENT ON DATABASE ${database} IS '${labelKey}=${id}';`, false, true);
    for (const role of [authRole, restRole]) {
      // Disable statement logging for this session before sending disposable passwords.
      rolesCreated.push(role);
      await sql(sourceDatabase, `SET log_statement='none'; SET log_min_error_statement='panic'; BEGIN; CREATE ROLE ${role} LOGIN NOINHERIT PASSWORD '${password}'; COMMENT ON ROLE ${role} IS '${labelKey}=${id}'; COMMIT;`);
    }
    await sql(database, `REVOKE CONNECT ON DATABASE ${database} FROM PUBLIC;
      GRANT CONNECT ON DATABASE ${database} TO postgres,${authRole},${restRole};
      CREATE SCHEMA extensions; CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
      CREATE EXTENSION "uuid-ossp" WITH SCHEMA extensions;
      CREATE SCHEMA auth AUTHORIZATION ${authRole};
      GRANT USAGE ON SCHEMA public,extensions,auth TO anon,authenticated,service_role,${authRole},${restRole};
      GRANT anon,authenticated,service_role TO ${restRole};
      ALTER ROLE ${authRole} IN DATABASE ${database} SET search_path=auth,public,extensions;
      ALTER DATABASE ${database} SET search_path=public,extensions;`);
    networkCreated = true;
    await command(["docker", "network", "create", "--label", `${labelKey}=${id}`, network]);
    gateway = Deno.serve({ hostname: "127.0.0.1", port: 0, onListen: () => {} }, async (request) => {
      const url = new URL(request.url);
      // Node-side test fixtures only. Browser/app never receive a service key.
      // No CORS on this route, no credential-returning endpoint, fixed operations.
      if (cloudUi && url.pathname.startsWith("/__cloud_ui/")) {
        if (request.headers.get("x-renewly-fixture") !== fixtureKey || request.headers.has("origin")) return new Response("forbidden", { status: 403 });
        const path = url.pathname.slice("/__cloud_ui".length);
        const admin = path === "/auth/v1/admin/users" && request.method === "POST" || /^\/auth\/v1\/admin\/users\/[a-f0-9-]{36}$/.test(path) && request.method === "DELETE";
        const seed = path === "/rest/v1/extractions" && request.method === "POST";
        if (!admin && !seed) return new Response("not found", { status: 404 });
        const origin = admin ? authOrigin : restOrigin;
        const prefix = admin ? "/auth/v1" : "/rest/v1";
        try {
          return await fetch(`${origin}${path.slice(prefix.length)}`, { method: request.method, headers: {
            Authorization: `Bearer ${serviceRoleKey}`, apikey: serviceRoleKey, "Content-Type": "application/json", Prefer: "return=representation",
          }, body: request.method === "DELETE" ? undefined : await request.arrayBuffer(), redirect: "error", signal: AbortSignal.timeout(15_000) });
        } catch { return new Response("fixture unavailable", { status: 502 }); }
      }
      const prefix = url.pathname.startsWith("/auth/v1/") ? "/auth/v1" : url.pathname.startsWith("/rest/v1/") ? "/rest/v1" : undefined;
      if (!prefix) return new Response("not found", { status: 404 });
      const cors = {
        "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info,prefer,range,x-supabase-api-version,accept-profile,content-profile,x-retry-count",
        "Access-Control-Expose-Headers": "content-range",
      };
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      const origin = prefix === "/auth/v1" ? authOrigin : restOrigin;
      if (!origin) return new Response("starting", { status: 503 });
      const headers = new Headers(request.headers);
      headers.delete("host");
      try {
        const response = await fetch(`${origin}${url.pathname.slice(prefix.length)}${url.search}`, {
          method: request.method, headers,
          body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer(),
          redirect: "manual", signal: AbortSignal.timeout(30_000),
        });
        const returnedHeaders = new Headers(response.headers);
        // fetch may decompress the upstream body; do not forward wire-level
        // compression/length metadata for the reconstructed response.
        returnedHeaders.delete("content-encoding"); returnedHeaders.delete("content-length");
        for (const [key, value] of Object.entries(cors)) returnedHeaders.set(key, value);
        return new Response(response.body, { status: response.status, headers: returnedHeaders });
      } catch { return new Response("isolated backend unavailable", { status: 502, headers: cors }); }
    });
    if (gateway.addr.transport !== "tcp") throw new Error("gateway must use TCP loopback");
    const url = `http://127.0.0.1:${gateway.addr.port}`;
    authOrigin = await createContainer(authName, containers[1].Image, 9999, {
      GOTRUE_API_HOST: "0.0.0.0", GOTRUE_API_PORT: "9999", API_EXTERNAL_URL: `${url}/auth/v1`,
      GOTRUE_SITE_URL: url, GOTRUE_DB_DRIVER: "postgres", GOTRUE_DB_NAMESPACE: "auth",
      GOTRUE_DB_DATABASE_URL: `postgres://${authRole}:${password}@${dbContainer}:5432/${database}?sslmode=disable`,
      GOTRUE_JWT_SECRET: jwtSecret, GOTRUE_JWT_EXP: "3600", GOTRUE_JWT_AUD: "authenticated",
      GOTRUE_JWT_DEFAULT_GROUP_NAME: "authenticated", GOTRUE_JWT_ADMIN_ROLES: "service_role",
      GOTRUE_DISABLE_SIGNUP: "false", GOTRUE_EXTERNAL_EMAIL_ENABLED: "true", GOTRUE_MAILER_AUTOCONFIRM: "true",
      GOTRUE_LOG_LEVEL: "error", GOTRUE_TRACING_ENABLED: "false", GOTRUE_METRICS_ENABLED: "false",
    });
    await waitFor(`${authOrigin}/health`, "isolated GoTrue");
    console.info("Installed GoTrue bootstrapped a fresh Auth schema (no rows copied).");
    await sql(database, `GRANT ALL ON SCHEMA auth TO postgres;
      GRANT ALL ON ALL TABLES IN SCHEMA auth TO postgres WITH GRANT OPTION;
      GRANT ALL ON ALL SEQUENCES IN SCHEMA auth TO postgres;
      GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO postgres;`);
    const storageDump = await command(["docker", "exec", dbContainer, "pg_dump", "-U", "supabase_admin", "-d", sourceDatabase,
      "--schema-only", "--schema=storage", "--no-owner", "--no-privileges"]);
    await sql(database, storageBootstrapSql(storageDump.stdout), false, false, true);
    await sql(database, `GRANT USAGE ON SCHEMA storage,auth,extensions,public TO anon,authenticated,service_role;
      GRANT ALL ON ALL TABLES IN SCHEMA storage TO anon,authenticated,service_role;
      GRANT ALL ON ALL SEQUENCES IN SCHEMA storage TO anon,authenticated,service_role;
      GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA storage,auth TO anon,authenticated,service_role;
      ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO service_role;
      ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;
      ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;`);

    for (const path of migrationPaths) {
      if (path.endsWith(`/${candidateMigration}`)) {
        await sql(database, `BEGIN READ ONLY; ${candidateMigrationPreflightSql()} ROLLBACK;`);
        // Genuine legacy fixture, confined to an uncommitted disposable transaction.
        const rejected = await sql(database, `BEGIN;
          INSERT INTO auth.users(id,email) VALUES ('98765432-1234-4234-8234-123456789abc','preflight@example.invalid');
          INSERT INTO public.extractions(user_id,candidate,candidate_status,adapter) VALUES ('98765432-1234-4234-8234-123456789abc','{}','confirmed','regex');
          ${candidateMigrationPreflightSql()} ROLLBACK;`, true);
        if (rejected.success || !rejected.stderr.includes("candidate migration blocked: 1 legacy confirmed candidates have no receipt")) {
          throw new Error(`legacy confirmation preflight regression failed: ${redact(rejected.stderr)}`);
        }
        console.info("Read-only preflight rejects legacy confirmed-without-receipt fixtures.");
      }
      // Match the CLI migration owner, rather than running app functions as
      // supabase_admin/superuser and hiding permission problems.
      await sql(database, `BEGIN;\n${await Deno.readTextFile(new URL(path, root))}\nCOMMIT;`, false, false, true);
      console.info(`Migration passed: ${path.split("/").at(-1)}`);
    }
    await sql(database, "CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;");
    let assertionCount = 0;
    for (const path of sqlPaths) {
      const result = await sql(database, await Deno.readTextFile(new URL(path, root)), false, false, true);
      let count: number;
      try { count = assertTapPassed(result.stdout); } catch (error) {
        throw new Error(`${path}: ${error instanceof Error ? error.message : String(error)}\n${redact(result.stdout)}`);
      }
      assertionCount += count;
      console.info(`pgTAP passed: ${path.split("/").at(-1)} (${count} assertions)`);
    }
    console.info(`All ${migrationPaths.length} migrations and ${sqlPaths.length} SQL suites passed (${assertionCount} assertions).`);
    if (!sqlOnly) {
      restOrigin = await createContainer(restName, containers[2].Image, 3000, {
        PGRST_DB_URI: `postgres://${restRole}:${password}@${dbContainer}:5432/${database}?sslmode=disable`,
        PGRST_DB_SCHEMAS: "public", PGRST_DB_EXTRA_SEARCH_PATH: "public,extensions",
        PGRST_DB_ANON_ROLE: "anon", PGRST_JWT_SECRET: jwtSecret,
        PGRST_SERVER_PORT: "3000", PGRST_LOG_LEVEL: "error",
      });
      await waitFor(`${restOrigin}/`, "isolated PostgREST", { Authorization: `Bearer ${anonKey}` });
      // Actual GoTrue user/session + PostgREST request, independently of transport suites.
      const email = `harness-${id}@example.invalid`;
      const userPassword = randomBytes(32).toString("hex");
      secrets.push(userPassword);
      const admin = await fetch(`${url}/auth/v1/admin/users`, { method: "POST", headers: {
        Authorization: `Bearer ${serviceRoleKey}`, apikey: serviceRoleKey, "Content-Type": "application/json",
      }, body: JSON.stringify({ email, password: userPassword, email_confirm: true }), signal: AbortSignal.timeout(10_000) });
      if (!admin.ok) { await admin.body?.cancel(); throw new Error(`isolated Auth admin probe failed: HTTP ${admin.status}`); }
      const user = await admin.json() as { id: string };
      const login = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: "POST", headers: {
        apikey: anonKey, "Content-Type": "application/json",
      }, body: JSON.stringify({ email, password: userPassword }), signal: AbortSignal.timeout(10_000) });
      if (!login.ok) { await login.body?.cancel(); throw new Error(`isolated Auth password grant failed: HTTP ${login.status}`); }
      const session = await login.json() as { access_token: string };
      if (!session.access_token) throw new Error("GoTrue did not issue an access token");
      secrets.push(session.access_token);
      const profile = await fetch(`${url}/rest/v1/profiles?select=id`, { headers: { apikey: anonKey, Authorization: `Bearer ${session.access_token}` }, signal: AbortSignal.timeout(10_000) });
      const profiles = await profile.json() as Array<{ id: string }>;
      if (!profile.ok || profiles.length !== 1 || profiles[0].id !== user.id) throw new Error("Auth-issued JWT did not read exactly its own bootstrapped profile");
      const removal = await fetch(`${url}/auth/v1/admin/users/${user.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${serviceRoleKey}` }, signal: AbortSignal.timeout(10_000) });
      await removal.body?.cancel();
      if (!removal.ok) throw new Error("Auth probe user cleanup failed");
      console.info("Actual GoTrue password-grant JWT authenticated through isolated PostgREST.");
      if (!smokeOnly) {
        const result = await command(["deno", "test", "--allow-env", "--allow-net", "--allow-read", ...transportPaths], {
          env: { TEST_SUPABASE_URL: url, TEST_SUPABASE_ANON_KEY: anonKey, TEST_SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey }, timeout: 180_000,
        });
        if (!/\b[1-9]\d* passed\b/.test(result.stdout) || /\bSKIP\b|\b[1-9]\d* (?:ignored|filtered out)\b/i.test(result.stdout)) {
          throw new Error("transport suite ran no checks or skipped checks; refusing to report a pass");
        }
        console.info(redact(result.stdout).trim());
      }
      if (cloudUi) {
        // Explicit allowlist: app/export process does not inherit any server or
        // test credential, caller .env configuration, or provider keys.
        const publicEnv: Record<string, string> = { CI: "1", EXPO_NO_DOTENV: "1", EXPO_NO_TELEMETRY: "1",
          EXPO_PUBLIC_SUPABASE_URL: url, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: anonKey };
        for (const name of ["PATH", "HOME", "TMPDIR", "SystemRoot", "PLAYWRIGHT_BROWSERS_PATH"]) {
          const value = Deno.env.get(name); if (value) publicEnv[name] = value;
        }
        bundleDir = await Deno.makeTempDir({ dir: "/var/folders/d8/dpghb_bx3ms6cswhg0l7w2gh0000gn/T/omnirush", prefix: "renewly-cloud-ui-" });
        await command(["node", "../../node_modules/expo/bin/cli", "export", "--clear", "--platform", "web", "--output-dir", bundleDir], {
          cwd: new URL("apps/mobile/", root), env: publicEnv, clearEnv: true, timeout: 180_000,
        });
        // Independently ensure the freshly generated client contains public
        // config but no disposable backend secret; never print file content.
        let hasPublicUrl = false;
        let hasPublicKey = false;
        const inspectBundle = async (directory: string): Promise<void> => {
          for await (const entry of Deno.readDir(directory)) {
            const path = `${directory}/${entry.name}`;
            if (entry.isDirectory) await inspectBundle(path);
            else if (entry.isFile && /\.(js|json|html|map)$/.test(entry.name)) {
              const content = await Deno.readTextFile(path);
              if ([serviceRoleKey, jwtSecret, password, fixtureKey].some(value => content.includes(value))) throw new Error("Server secret found in mobile bundle (content withheld)");
              hasPublicUrl ||= content.includes(url); hasPublicKey ||= content.includes(anonKey);
            }
          }
        };
        await inspectBundle(bundleDir);
        if (!hasPublicUrl || !hasPublicKey) throw new Error(`Fresh mobile bundle is missing ephemeral public configuration (URL present: ${hasPublicUrl}, key present: ${hasPublicKey})`);
        const portProbe = Deno.listen({ hostname: "127.0.0.1", port: 0 });
        const port = (portProbe.addr as Deno.NetAddr).port; portProbe.close();
        const browserEnv = { ...publicEnv, TEST_SUPABASE_URL: url, TEST_SUPABASE_ANON_KEY: anonKey,
          TEST_CLOUD_FIXTURE_KEY: fixtureKey, MOBILE_CLOUD_PORT: String(port), MOBILE_CLOUD_BUNDLE: bundleDir };
        const result = await command(["node", "node_modules/@playwright/test/cli.js", "test", "--config", "playwright.mobile-cloud.config.ts"], {
          env: browserEnv, clearEnv: true, timeout: 240_000,
        });
        if (!/Cloud UI checks: [1-9]\d* passed, 0 failed, 0 skipped; passed/.test(result.stdout)) throw new Error("Cloud UI ran no checks or skipped checks; refusing to report a pass");
        console.info(redact(result.stdout).trim());
      }
    }
  } finally {
    // No wildcards/prune; verify exact ownership before touching resources.
    const clean = async (description: string, callback: () => Promise<unknown>) => {
      try { await callback(); } catch (error) { cleanupFailed = true; console.error(redact(`Cleanup failed (${description}): ${error instanceof Error ? error.message : String(error)}`)); }
    };
    if (bundleDir) await clean("temporary public mobile bundle and test artifacts", () => Deno.remove(bundleDir!, { recursive: true }));
    if (gateway) await clean("loopback gateway", () => gateway!.shutdown());
    for (const name of createdContainers.reverse()) await clean(name, async () => {
      const owner = await command(["docker", "inspect", "--format", `{{index .Config.Labels "${labelKey}"}}`, name], { cleanup: true, allowFailure: true });
      if (!owner.success && owner.stderr.includes("No such object")) return;
      if (owner.stdout.trim() !== id) throw new Error("resource ownership label mismatch");
      await command(["docker", "rm", "--force", name], { cleanup: true });
    });
    if (networkCreated) await clean(network, async () => {
      const owner = await command(["docker", "network", "inspect", "--format", `{{index .Labels "${labelKey}"}}`, network], { cleanup: true, allowFailure: true });
      if (!owner.success && owner.stderr.includes("not found")) return;
      if (owner.stdout.trim() !== id) throw new Error("network ownership label mismatch");
      await command(["docker", "network", "rm", network], { cleanup: true });
    });
    if (databaseCreated) await clean(database, async () => {
      const owner = await sql(sourceDatabase, `SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname='${database}';`, false, true);
      if (owner.stdout.trim() !== `${labelKey}=${id}`) throw new Error("database ownership label mismatch");
      await sql(sourceDatabase, `DROP DATABASE ${database} WITH (FORCE);`, false, true);
    });
    for (const role of rolesCreated.reverse()) await clean(role, async () => {
      const owner = await sql(sourceDatabase, `SELECT shobj_description(oid,'pg_authid') FROM pg_roles WHERE rolname='${role}';`, false, true);
      if (!owner.stdout.trim()) return; // Transactional role creation did not commit.
      if (owner.stdout.trim() !== `${labelKey}=${id}`) throw new Error("role ownership label mismatch");
      await sql(sourceDatabase, `DROP ROLE ${role};`, false, true);
    });
    Deno.removeSignalListener("SIGINT", signalHandler);
    Deno.removeSignalListener("SIGTERM", signalHandler);
    if (cleanupFailed) {
      Deno.exitCode = 1;
      console.error(`Own-resource cleanup incomplete; inspect label ${labelKey}=${id}`);
    } else console.info("Disposable resources removed.");
  }
}

if (import.meta.main) {
  try { await main(); } catch (error) {
    console.error(redact(error instanceof Error ? error.message : String(error)));
    Deno.exitCode = 1;
  }
}
