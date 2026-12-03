// Read-only deploy preflight. Never print provider responses or credentials.
export function validateWorker(settings, schedules) {
  const bindings = settings?.bindings;
  if (!Array.isArray(bindings)) throw Error('Worker settings unavailable');
  for (const name of ['BOT_TOKEN','OWNER_CHAT_ID','WEBHOOK_SECRET'])
    if (!bindings.some(b => b?.name === name && b.type === 'secret_text'))
      throw Error('Expected owner bot secret binding is absent');
  if (!bindings.some(b => b?.name === 'NOTES' && b.type === 'durable_object_namespace' && b.class_name === 'Notes' && (!b.script_name || b.script_name === 'askakshay-telegram')))
    throw Error('Expected existing Notes binding is absent');
  if (!Array.isArray(schedules?.schedules) || schedules.schedules.length !== 1 || schedules.schedules[0]?.cron !== '*/5 * * * *')
    throw Error('Existing Worker schedule differs; deployment blocked');
}
export async function checkExistingWorker({account, token, get = fetch}) {
  if (!/^[a-f0-9]{32}$/.test(account || '') || !token) throw Error('Cloudflare release credentials unavailable');
  const base = 'https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/scripts/askakshay-telegram';
  async function read(path) {
    const response = await get(base + path, {redirect:'error',signal:AbortSignal.timeout(10_000),headers:{authorization:'Bearer '+token}});
    if (!response.ok) throw Error('Cannot verify existing Telegram Worker (HTTP '+response.status+')');
    const body = await response.json();
    if (body?.success !== true) throw Error('Could not verify existing Telegram Worker');
    return body.result;
  }
  validateWorker(...await Promise.all([read('/settings'),read('/schedules')]));
}
if (process.argv[1] && new URL('file://' + process.argv[1]).href === import.meta.url) {
  try {
    await checkExistingWorker({account:process.env.CLOUDFLARE_ACCOUNT_ID,token:process.env.CLOUDFLARE_API_TOKEN});
    console.log('Existing Telegram Worker, bindings and schedule verified.');
  } catch (error) {
    const message = String(error?.message || '');
    console.error(/^(Cannot verify existing Telegram Worker \(HTTP \d+\)|Could not verify existing Telegram Worker|Expected .* binding is absent|Existing Worker schedule differs; deployment blocked|Cloudflare release credentials unavailable|Worker settings unavailable)$/.test(message) ? message : 'Telegram Worker preflight failed.');
    process.exitCode=1;
  }
}
