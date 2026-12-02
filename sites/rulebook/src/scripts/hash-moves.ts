// The old Entries page had tabs; its anchors now have pages of their own. Old links keep working.
const to: Record<string, string> = { '#screens': '/screens/', '#tab-screens': '/screens/', '#record': '/record/', '#tab-record': '/record/', '#run-history': '/screens/#runs' };
if (to[location.hash]) location.replace(to[location.hash]);
