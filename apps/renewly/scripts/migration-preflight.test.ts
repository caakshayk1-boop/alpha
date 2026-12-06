import { assertTapPassed, storageBootstrapSql } from "./migration-preflight.ts";

function assert(condition: boolean): void {
  if (!condition) throw new Error("assertion failed");
}

function throws(callback: () => unknown): void {
  let failed = false;
  try { callback(); } catch { failed = true; }
  assert(failed);
}

Deno.test("TAP accepts complete plans and rejects psql-success assertion failures", () => {
  assert(assertTapPassed("fixture output\nok 1 - first\nok 2 - second\n1..2\n") === 2);
  throws(() => assertTapPassed("ok 1 - first\nnot ok 2 - failed\n1..2\n"));
  throws(() => assertTapPassed("Bail out! broken fixture\n"));
  throws(() => assertTapPassed("ok 1 - truncated\n"));
  throws(() => assertTapPassed("ok 1\n1..2\n"));
  throws(() => assertTapPassed("ok 2\n1..1\n"));
  throws(() => assertTapPassed("ok 1 # SKIP unavailable\n1..1\n"));
  throws(() => assertTapPassed("ok 1 # TODO broken\n1..1\n"));
  throws(() => assertTapPassed("1..0\n"));
});

Deno.test("Storage schema bootstrap strips only the repo policy and fails closed on unknown policies", () => {
  const ddl = "CREATE TABLE storage.objects (id uuid);\n";
  assert(storageBootstrapSql(`${ddl}CREATE POLICY renewly_documents_read ON storage.objects\n FOR SELECT USING (true);\n`) === ddl);
  throws(() => storageBootstrapSql(`${ddl}CREATE POLICY unexpected ON storage.objects USING (true);\n`));
});
