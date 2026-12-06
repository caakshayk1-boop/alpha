/**
 * Disposable local-stack transport test for household item visibility.
 *
 * This deliberately uses Auth-issued user JWTs and the PostgREST HTTP API;
 * pgTAP covers the same policies below the transport boundary. No cloud URL
 * or credential is accepted by this test.
 *
 * Run from the renewly directory:
 *   deno test --allow-env --allow-net --allow-read --allow-run supabase/tests/postgrest.integration.ts
 */

type Config = {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
};

type User = {
  id: string;
  email: string;
  password: string;
  accessToken?: string;
};

const repoRoot = new URL("../..", import.meta.url);

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function localUrl(url: string, isolated = false): boolean {
  try {
    const parsed = new URL(url);
    return (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost") &&
      (isolated || parsed.port === "54321") &&
      ["http:", "https:"].includes(parsed.protocol) &&
      !parsed.username && !parsed.password && !parsed.search && !parsed.hash && parsed.pathname === "/";
  } catch {
    return false;
  }
}

function parseStatusEnv(output: string): Partial<Config> {
  const values: Record<string, string> = {};
  for (const line of output.split("\n")) {
    const match = line.match(/^([A-Z_]+)="([^"]*)"$/);
    if (match) values[match[1]] = match[2];
  }
  return {
    url: values.API_URL,
    anonKey: values.ANON_KEY,
    serviceRoleKey: values.SERVICE_ROLE_KEY,
  };
}

async function localConfig(): Promise<{ config?: Config; reason?: string }> {
  const isolated = ["TEST_SUPABASE_URL", "TEST_SUPABASE_ANON_KEY", "TEST_SUPABASE_SERVICE_ROLE_KEY"].some(name => Deno.env.get(name));
  const envUrl = Deno.env.get(isolated ? "TEST_SUPABASE_URL" : "SUPABASE_URL");
  const envAnonKey = Deno.env.get(isolated ? "TEST_SUPABASE_ANON_KEY" : "SUPABASE_ANON_KEY");
  const envServiceRoleKey = Deno.env.get(isolated ? "TEST_SUPABASE_SERVICE_ROLE_KEY" : "SUPABASE_SERVICE_ROLE_KEY");
  if (isolated && (!envUrl || !envAnonKey || !envServiceRoleKey)) return { reason: "all three isolated TEST_SUPABASE_* variables are required" };
  let values: Partial<Config> = {
    url: envUrl,
    anonKey: envAnonKey,
    serviceRoleKey: envServiceRoleKey,
  };

  if (!values.url || !values.anonKey || !values.serviceRoleKey) {
    try {
      const command = new Deno.Command("supabase", {
        args: ["status", "--workdir", Deno.realPathSync(repoRoot), "-o", "env"],
        stdout: "piped",
        stderr: "piped",
      });
      const result = await command.output();
      if (result.success) {
        values = {
          ...parseStatusEnv(new TextDecoder().decode(result.stdout)),
          ...(envUrl ? { url: envUrl } : {}),
          ...(envAnonKey ? { anonKey: envAnonKey } : {}),
          ...(envServiceRoleKey ? { serviceRoleKey: envServiceRoleKey } : {}),
        };
      } else {
        const stderr = new TextDecoder().decode(result.stderr).trim().replaceAll("\n", " ");
        return { reason: `supabase status failed${stderr ? `: ${stderr}` : ""}` };
      }
    } catch (error) {
      return { reason: `supabase CLI unavailable: ${error instanceof Error ? error.message : String(error)}` };
    }
  }

  if (!values.url || !values.anonKey || !values.serviceRoleKey) {
    return { reason: "local Supabase status did not provide API_URL, ANON_KEY and SERVICE_ROLE_KEY" };
  }
  if (!localUrl(values.url, isolated)) {
    let origin = values.url;
    try {
      origin = new URL(values.url).origin;
    } catch {
      // Keep the diagnostic deterministic without throwing from preflight.
    }
    return { reason: `refusing non-local SUPABASE_URL (${origin})` };
  }

  try {
    const response = await fetch(`${values.url}/rest/v1/`, {
      headers: { apikey: values.anonKey },
      redirect: "error",
    });
    if (!response.ok && response.status !== 401) {
      return { reason: `local PostgREST health check returned HTTP ${response.status}` };
    }
  } catch (error) {
    return { reason: `local PostgREST is unreachable: ${error instanceof Error ? error.message : String(error)}` };
  }

  return { config: values as Config };
}

function headers(key: string, token?: string, json = false): HeadersInit {
  return {
    apikey: key,
    Authorization: `Bearer ${token ?? key}`,
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

async function responseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function rest(
  config: Config,
  method: string,
  path: string,
  key: string,
  body?: unknown,
  prefer = "return=representation",
): Promise<{ response: Response; body: unknown }> {
  const serviceRequest = key === config.serviceRoleKey;
  const response = await fetch(`${config.url}/rest/v1/${path}`, {
    method,
    // PostgREST receives the public key in `apikey` and the Auth-issued JWT
    // separately. Service-role fixture writes use the service key for both.
    headers: {
      ...headers(serviceRequest ? config.serviceRoleKey : config.anonKey, serviceRequest ? undefined : key, body !== undefined),
      Prefer: prefer,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const parsed = await responseBody(response);
  assert(response.ok, `${method} ${path} returned HTTP ${response.status}: ${JSON.stringify(parsed)}`);
  return { response, body: parsed };
}

async function rpc(config: Config, name: string, token: string, body: Record<string, unknown>): Promise<unknown> {
  const { body: result } = await rest(config, "POST", `rpc/${name}`, token, body, "return=representation");
  return result;
}

async function createUser(config: Config, label: string): Promise<User> {
  const id = crypto.randomUUID();
  const user: User = {
    id,
    email: `postgrest-${label}-${id}@example.invalid`,
    password: `Local-${crypto.randomUUID()}-9a!`,
  };
  const response = await fetch(`${config.url}/auth/v1/admin/users`, {
    method: "POST",
    headers: { ...headers(config.serviceRoleKey, undefined, true) },
    body: JSON.stringify({
      id: user.id,
      email: user.email,
      password: user.password,
      email_confirm: true,
    }),
  });
  const result = await responseBody(response);
  assert(response.ok, `creating ${label} user returned HTTP ${response.status}: ${JSON.stringify(result)}`);
  assert(result && typeof result === "object" && "id" in result, `creating ${label} user returned no id`);
  user.id = String((result as { id: string }).id);
  return user;
}

async function login(config: Config, user: User): Promise<string> {
  const response = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { ...headers(config.anonKey, undefined, true) },
    body: JSON.stringify({ email: user.email, password: user.password }),
  });
  const result = await responseBody(response);
  assert(response.ok, `login for ${user.email} returned HTTP ${response.status}: ${JSON.stringify(result)}`);
  assert(result && typeof result === "object" && "access_token" in result, `login for ${user.email} returned no access token`);
  return String((result as { access_token: string }).access_token);
}

async function deleteUser(config: Config, user: User): Promise<void> {
  const response = await fetch(`${config.url}/auth/v1/admin/users/${user.id}`, {
    method: "DELETE",
    headers: headers(config.serviceRoleKey),
  });
  const result = await responseBody(response);
  assert(response.ok || response.status === 404, `cleanup for ${user.email} returned HTTP ${response.status}: ${JSON.stringify(result)}`);
}

function rows(body: unknown): Record<string, unknown>[] {
  assert(Array.isArray(body), `expected PostgREST array, got ${JSON.stringify(body)}`);
  return body as Record<string, unknown>[];
}

function assertNoRows(body: unknown, message: string): void {
  if (body !== null) assert(rows(body).length === 0, message);
}

function record(body: unknown, message: string): Record<string, unknown> {
  assert(body && typeof body === "object" && !Array.isArray(body), message);
  return body as Record<string, unknown>;
}

Deno.test("PostgREST enforces household invitation lifecycle, item visibility, and revocation", async () => {
  const checked = await localConfig();
  if (!checked.config) {
    throw new Error(`PostgREST integration unavailable: ${checked.reason}`);
  }
  const config = checked.config;
  const owner = await createUser(config, "owner");
  const viewer = await createUser(config, "viewer");
  const guest = await createUser(config, "guest");
  let householdId: string | undefined;
  let sharedItemId: string | undefined;
  let privateItemId: string | undefined;
  let viewerItemId: string | undefined;

  try {
    owner.accessToken = await login(config, owner);
    viewer.accessToken = await login(config, viewer);
    guest.accessToken = await login(config, guest);

    householdId = String(await rpc(config, "create_household", owner.accessToken, { p_name: "PostgREST test home" }));
    assert(householdId.length > 0, "create_household returned no household id");

    const firstInvitation = record(await rpc(config, "invite_household_member", owner.accessToken, {
      p_household: householdId,
      p_user: guest.id,
      p_role: "adult",
    }), "invitation RPC returned no object");
    const firstToken = String(firstInvitation.token);
    const invitationId = String(firstInvitation.invitationId);
    assert(/^[A-Za-z0-9_-]{43}$/.test(firstToken), "invitation token is opaque and URL-safe");
    assert(rows((await rest(config, "GET", "households?select=id", guest.accessToken)).body).length === 0, "pending invite grants no household read");
    assert(rows((await rest(config, "GET", "household_invitations?select=id", guest.accessToken)).body).length === 0, "invitee cannot read token metadata");
    const rotatedInvitation = record(await rpc(config, "rotate_household_invitation", owner.accessToken, {
      p_invitation: invitationId,
    }), "rotation RPC returned no object");
    const rotatedToken = String(rotatedInvitation.token);
    assert(rotatedToken !== firstToken && Number(rotatedInvitation.tokenVersion) === 2, "rotation replaces token and increments version");
    let staleAccepted = true;
    try {
      await rpc(config, "accept_household_invitation", guest.accessToken, {
        p_token: firstToken,
        p_confirmation: "ACCEPT_HOUSEHOLD_INVITATION",
      });
    } catch {
      staleAccepted = false;
    }
    assert(!staleAccepted, "rotated token cannot be accepted");
    const accepted = record(await rpc(config, "accept_household_invitation", guest.accessToken, {
      p_token: rotatedToken,
      p_confirmation: "ACCEPT_HOUSEHOLD_INVITATION",
    }), "acceptance RPC returned no object");
    assert(accepted.householdId === householdId && accepted.memberId === guest.id, "target accepts current invitation with explicit confirmation");
    assert(rows((await rest(config, "GET", `households?select=id&id=eq.${householdId}`, guest.accessToken)).body).length === 1, "accepted member can read household metadata");
    const invitationAudit = rows((await rest(config, "GET", `permission_events?select=action,target_id&household_id=eq.${householdId}&target_id=eq.${guest.id}&action=eq.member.joined`, owner.accessToken)).body);
    assert(invitationAudit.length === 1, "acceptance writes a server-owned join audit event");

    await rest(config, "POST", "household_members", config.serviceRoleKey, [{
      household_id: householdId,
      user_id: viewer.id,
      role: "adult",
      status: "active",
    }], "return=minimal");

    const ownerHouseholds = rows((await rest(
      config,
      "GET",
      `households?select=id,name&id=eq.${householdId}`,
      owner.accessToken,
    )).body);
    assert(ownerHouseholds.length === 1 && ownerHouseholds[0].id === householdId, "owner cannot read their household over PostgREST");
    const viewerHouseholds = rows((await rest(
      config,
      "GET",
      `households?select=id,name&id=eq.${householdId}`,
      viewer.accessToken,
    )).body);
    assert(viewerHouseholds.length === 1 && viewerHouseholds[0].id === householdId, "active member cannot read household metadata over PostgREST");
    const viewerMemberships = rows((await rest(
      config,
      "GET",
      `household_members?select=user_id,role,status&household_id=eq.${householdId}&order=user_id.asc`,
      viewer.accessToken,
    )).body);
    assert(
      viewerMemberships.length === 3 &&
        viewerMemberships.every((member) => member.role === (member.user_id === owner.id ? "owner" : "adult") && member.status === "active"),
      "active member cannot read the household membership roster over PostgREST",
    );

    sharedItemId = crypto.randomUUID();
    privateItemId = crypto.randomUUID();
    viewerItemId = crypto.randomUUID();
    const baseItem = (id: string, title: string) => ({
      id,
      title,
      expires_at: "2099-01-01",
      anchor_day: 1,
      status: "active",
      renewal_cycle: "none",
      reminder_offsets: [],
      source: "manual",
      notes: "transport fixture only",
    });
    await rest(config, "POST", "items", owner.accessToken, [
      baseItem(sharedItemId, "Shared item"),
      baseItem(privateItemId, "Private item"),
    ], "return=minimal");
    await rest(config, "POST", "items", viewer.accessToken, [baseItem(viewerItemId, "Viewer personal item")], "return=minimal");
    await rpc(config, "set_item_access", owner.accessToken, {
      p_item: sharedItemId,
      p_household: householdId,
      p_visibility: "household",
      p_selected: [],
      p_space: null,
    });

    const viewerItemsBefore = rows((await rest(
      config,
      "GET",
      "items?select=id,title,user_id&order=id.asc",
      viewer.accessToken,
    )).body);
    assert(viewerItemsBefore.some((item) => item.id === sharedItemId), "active household member cannot read shared item over PostgREST");
    assert(viewerItemsBefore.some((item) => item.id === viewerItemId), "viewer lost personal item over PostgREST");
    assert(!viewerItemsBefore.some((item) => item.id === privateItemId), "private item leaked to household member over PostgREST");

    const accessBefore = rows((await rest(
      config,
      "GET",
      `responsibility_access?select=item_id,visibility&item_id=eq.${sharedItemId}`,
      viewer.accessToken,
    )).body);
    assert(accessBefore.length === 1 && accessBefore[0].visibility === "household", "shared access metadata is not visible to authorized member");

    const update = await rest(config, "PATCH", `items?id=eq.${sharedItemId}`, viewer.accessToken, { title: "Viewer tampered" });
    assertNoRows(update.body, "viewer updated an item they do not own");
    const remove = await rest(config, "DELETE", `items?id=eq.${sharedItemId}`, viewer.accessToken);
    assertNoRows(remove.body, "viewer deleted an item they do not own");
    const privateUpdate = await rest(config, "PATCH", `items?id=eq.${privateItemId}`, viewer.accessToken, { title: "Private tampered" });
    assertNoRows(privateUpdate.body, "viewer updated a private item they do not own");
    const privateRemove = await rest(config, "DELETE", `items?id=eq.${privateItemId}`, viewer.accessToken);
    assertNoRows(privateRemove.body, "viewer deleted a private item they do not own");
    const ownerItem = rows((await rest(config, "GET", `items?select=id,title&id=eq.${sharedItemId}`, owner.accessToken)).body);
    assert(ownerItem.length === 1 && ownerItem[0].title === "Shared item", "cross-user write changed the owner item");
    const ownerPrivateItem = rows((await rest(config, "GET", `items?select=id,title&id=eq.${privateItemId}`, owner.accessToken)).body);
    assert(ownerPrivateItem.length === 1 && ownerPrivateItem[0].title === "Private item", "cross-user write changed the private owner item");

    await rpc(config, "set_household_member", owner.accessToken, {
      p_household: householdId,
      p_user: viewer.id,
      p_role: "adult",
      p_status: "revoked",
    });

    const viewerItemsAfter = rows((await rest(
      config,
      "GET",
      "items?select=id,title,user_id&order=id.asc",
      viewer.accessToken,
    )).body);
    assert(viewerItemsAfter.length === 1 && viewerItemsAfter[0].id === viewerItemId, "revocation did not remove shared item visibility");
    assert(rows((await rest(config, "GET", "households?select=id", viewer.accessToken)).body).length === 0, "revoked member can still read household metadata");
    assert(rows((await rest(config, "GET", `household_members?select=user_id&household_id=eq.${householdId}`, viewer.accessToken)).body).length === 0, "revoked member can still read the household membership roster");
    assert(rows((await rest(config, "GET", `responsibility_access?select=item_id&item_id=eq.${sharedItemId}`, viewer.accessToken)).body).length === 0, "revoked member can still read access metadata");

    const ownerItemsAfter = rows((await rest(config, "GET", `items?select=id,title&id=eq.${sharedItemId}`, owner.accessToken)).body);
    assert(ownerItemsAfter.length === 1 && ownerItemsAfter[0].id === sharedItemId, "revocation removed the owner's item");

    await rpc(config, "revoke_household_member", owner.accessToken, {
      p_household: householdId,
      p_user: guest.id,
      p_confirmation: "REVOKE_HOUSEHOLD_MEMBER",
      p_reason: "transport test cleanup",
    });
    assert(rows((await rest(config, "GET", `households?select=id&id=eq.${householdId}`, guest.accessToken)).body).length === 0, "revocation removes accepted member household visibility");
  } finally {
    // Auth deletion exercises the same cascade boundary used by account-delete.
    // Keep cleanup best-effort so the assertion failure remains the primary error.
    for (const user of [owner, viewer, guest]) {
      try {
        await deleteUser(config, user);
      } catch (error) {
        console.error(`cleanup failed for ${user.email}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }
});
