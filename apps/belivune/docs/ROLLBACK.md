# Belivune rollback procedure

Reviewed 19 November 2026. This is a documented procedure; a production rollback drill has not been performed.

1. Identify the known-good `belivune` Cloudflare deployment in Workers deployment history. The November 12 review release is `7ba5d748-7bce-412b-b6bf-9c472f58a4c9`.
2. Preserve a copy of the current source and generated deployment version. Ask pilot users to export their local JSON backups before changing versions. There is no server database to snapshot.
3. Roll back the Worker using Cloudflare deployment history, or build and deploy the known-good source with the Belivune config. Never change the Alpha or Tripwire route/config.
4. Open a fresh profile and an existing profile. Verify the landing, journal save, backup/restore, security headers, and offline update flow. Installed clients may still run the old cache until they accept the update or reopen.
5. Verify `belivune-v3`, `belivune-v2` and `luma-ritual-v1` behavior. Keep legacy keys. This release adds an optional `birthProfile`; older software does not understand it and may omit it on its next save. Preserve a newer JSON backup and re-import it when returning to a version that supports the field.
6. Data rollback is a separate explicit user restore. Settings → Import previews counts and replaces local state only after confirmation. Deleting a Worker or route does not erase browser data. Clearing browser storage is not a rollback mechanism.

A clean source export has been built without node_modules. A live rollback-and-restore exercise, alert-delivery test and committed release tag are still required for production readiness.
