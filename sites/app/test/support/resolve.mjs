let root = '';
export function initialize(d) { root = d.root; }
const MAP = [
  ['@twledger/', 'apps/tripwire/ledger/'], ['@tw/', 'apps/tripwire/src/'],
  ['@rbledger/', 'apps/lockedfree/ledger/'], ['@rbapp/', 'apps/lockedfree/src/app/'], ['@rb/', 'apps/lockedfree/src/lib/'],
  ['@twsite/', 'sites/tripwire/src/'], ['@rbsite/', 'sites/rulebook/src/'], ['@askakshay/ui/components/', 'sites/packages/ui/src/components/'], ['@askakshay/data/', 'sites/packages/data/src/'],
];
export async function resolve(spec, ctx, next) {
  const ui = /^@askakshay\/ui\/([\w-]+)$/.exec(spec);
  if (ui) return next(`${root}sites/packages/ui/src/${ui[1]}.mjs`, ctx);
  for (const [from, to] of MAP) if (spec.startsWith(from)) return next(root + to + spec.slice(from.length), ctx);
  return next(spec, ctx);
}
