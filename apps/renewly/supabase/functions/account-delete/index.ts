import { Backend } from "../_shared/backend.ts";
import { endpoint, exact, HttpError, jsonBody } from "../_shared/http.ts";

export const handler = endpoint(async (req) => {
  const backend = new Backend(); const userId = await backend.user(req);
  const body = await jsonBody(req); exact(body, ["confirm"]);
  if (body.confirm !== "DELETE_MY_ACCOUNT") throw new HttpError(400, "confirmation_required");
  await backend.markDeleting(userId);
  await backend.purgeStorage(userId);
  // Auth cascades erase relational data only AFTER the storage purge succeeds.
  await backend.deleteAuth(userId);
  return { deleted: true };
});
if (import.meta.main) Deno.serve(handler);
