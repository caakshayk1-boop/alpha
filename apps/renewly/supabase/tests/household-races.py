#!/usr/bin/env python3
"""Real PostgreSQL household races; Python stdlib + Docker only.

Run from any directory: python3 supabase/tests/household-races.py --repeat 2
Requires migration 005 in a running local supabase_db_renewly container.
No reset, packages, secrets, seed UUIDs, or invitation acceptance transport.
Each ordering is enforced by an open transaction and pg_blocking_pids(), not
timing guesses. All sessions/timeouts are bounded. Fresh random fixtures are
committed (necessary for concurrent sessions), then removed in finally.
This checks the database erasure boundary, not Auth HTTP/storage integration.
"""

import argparse
import queue
import subprocess
import threading
import time
import uuid


def quoted(value):
    return "'" + str(value).replace("'", "''") + "'"


class Database:
    def __init__(self, container):
        self.command = ["docker", "exec", "-i", container, "psql", "-X", "-qAt",
                        "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"]

    def run(self, sql, error=None):
        result = subprocess.run(self.command, input=self.prefix() + sql, text=True,
                                capture_output=True, timeout=15)
        if error:
            assert result.returncode != 0 and error in result.stderr, (
                f"expected SQLSTATE {error}, got {result.returncode}: {result.stderr}")
        else:
            assert result.returncode == 0, result.stderr
        return result.stdout.strip()

    @staticmethod
    def prefix():
        return ("\\set VERBOSITY verbose\nSET statement_timeout='8s'; "
                "SET lock_timeout='6s'; SET idle_in_transaction_session_timeout='12s';\n")


class Session:
    def __init__(self, db):
        self.name = "household-race-" + uuid.uuid4().hex
        self.lines = queue.Queue()
        self.errors = []
        self.process = subprocess.Popen(db.command, stdin=subprocess.PIPE,
                                        stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                        text=True, bufsize=1)
        self.readers = []
        for stream, target in [(self.process.stdout, self.lines.put),
                               (self.process.stderr, self.errors.append)]:
            thread = threading.Thread(target=lambda s=stream, t=target: [t(x.rstrip()) for x in s],
                                      daemon=True)
            thread.start()
            self.readers.append(thread)
        self.send(db.prefix() + f"SET application_name={quoted(self.name)};\n")

    def send(self, sql):
        self.process.stdin.write(sql + "\n")
        self.process.stdin.flush()

    def marker(self, marker):
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            try:
                line = self.lines.get(timeout=0.1)
                if line == marker:
                    return
            except queue.Empty:
                if self.process.poll() is not None:
                    break
        raise AssertionError(f"session did not reach {marker}: {' '.join(self.errors)}")

    def finish(self, error=None):
        if self.process.poll() is None:
            self.send("\\q")
            self.process.stdin.close()
        code = self.process.wait(timeout=10)
        for thread in self.readers:
            thread.join(timeout=1)
        errors = "\n".join(self.errors)
        if error:
            assert code != 0 and error in errors, f"expected {error}, got {code}: {errors}"
        else:
            assert code == 0, errors

    def close(self):
        if self.process.poll() is None:
            try:
                self.send("ROLLBACK;\n\\q")
                self.process.stdin.close()
                self.process.wait(timeout=3)
            except (BrokenPipeError, subprocess.TimeoutExpired):
                self.process.kill()
                self.process.wait(timeout=3)
        for stream in (self.process.stdin, self.process.stdout, self.process.stderr):
            stream.close()


class Fixture:
    def __init__(self, db):
        self.db = db
        for name in ("owner", "adult", "recipient", "other", "outsider", "home", "away",
                     "item", "personal", "owner_item", "space"):
            setattr(self, name, str(uuid.uuid4()))
        self.users = [self.owner, self.adult, self.recipient, self.other, self.outsider]

    def setup(self):
        users = ",".join(f"({quoted(u)},{quoted(u + '@household-race.invalid')})" for u in self.users)
        self.db.run(f"""
        BEGIN;
        INSERT INTO auth.users(id,email) VALUES {users};
        INSERT INTO public.households(id,name,owner_id) VALUES
          ('{self.home}','Race home','{self.owner}'),('{self.away}','Race away','{self.outsider}');
        INSERT INTO public.household_members(household_id,user_id,role,status) VALUES
          ('{self.home}','{self.owner}','owner','active'),
          ('{self.home}','{self.adult}','adult','active'),
          ('{self.home}','{self.recipient}','adult','active'),
          ('{self.home}','{self.other}','contributor','active'),
          ('{self.away}','{self.outsider}','owner','active');
        INSERT INTO public.items(id,user_id,title,reminder_offsets) VALUES
          ('{self.item}','{self.adult}','Synthetic shared item','{{}}'),
          ('{self.personal}','{self.recipient}','Synthetic personal item','{{}}'),
          ('{self.owner_item}','{self.owner}','Synthetic owner item','{{}}');
        INSERT INTO public.spaces(id,household_id,name) VALUES ('{self.space}','{self.home}','Race space');
        COMMIT;
        """)
        self.db.run("BEGIN;" + self.grant() + f"SELECT public.assign_household_item('{self.item}','{self.recipient}'); COMMIT;")

    def cleanup(self):
        # Remove household roots first: robust even when testing failed owner FKs.
        ids = ",".join(map(quoted, self.users))
        self.db.run(f"BEGIN; DELETE FROM public.households WHERE id IN ('{self.home}','{self.away}'); "
                    f"DELETE FROM auth.users WHERE id IN ({ids}); COMMIT;")
        assert self.db.run(f"SELECT count(*) FROM public.profiles WHERE id IN ({ids});") == "0"

    @staticmethod
    def actor(user):
        return f"SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub={quoted(user)};\n"

    def grant(self, recipient=None, visibility="selected"):
        selected = f"ARRAY['{recipient or self.recipient}']::uuid[]" if visibility == "selected" else "'{}'::uuid[]"
        return self.actor(self.adult) + f"SELECT public.set_item_access('{self.item}','{self.home}','{visibility}',{selected});\n"

    def revoke(self, user):
        return self.actor(self.owner) + f"SELECT public.set_household_member('{self.home}','{user}','adult','revoked');\n"

    def erase(self, user):
        # Matches the DB portion of account-delete: deleting fence, then Auth cascade.
        return f"UPDATE public.profiles SET deleting=true WHERE id='{user}'; DELETE FROM auth.users WHERE id='{user}';\n"

    def assert_sql(self, expression):
        assert self.db.run(f"SELECT ({expression})::text;") == "true", expression

    def assert_hidden(self, user):
        value = self.db.run("BEGIN;" + self.actor(user) + f"""
          SELECT (NOT public.can_read_household_item('{self.item}')
            AND NOT EXISTS(SELECT 1 FROM public.items WHERE id='{self.item}')
            AND NOT EXISTS(SELECT 1 FROM public.responsibility_access WHERE item_id='{self.item}')
            AND NOT EXISTS(SELECT 1 FROM public.permission_events WHERE target_id='{self.item}'))::text;
          ROLLBACK;
        """)
        assert value == "true", f"shared access leaked to synthetic viewer: {value}"


def race(db, first_sql, second_sql, second_error=None):
    first, second = Session(db), Session(db)
    try:
        first.send("BEGIN;\n" + first_sql + "\n\\echo FIRST_READY")
        first.marker("FIRST_READY")
        second.send("BEGIN;\n" + second_sql + "\nCOMMIT;\n\\echo SECOND_DONE")
        deadline = time.monotonic() + 4
        blocked = False
        while time.monotonic() < deadline:
            blocked = db.run(f"""SELECT EXISTS(SELECT 1 FROM pg_stat_activity a, pg_stat_activity b
              WHERE a.application_name='{second.name}' AND b.application_name='{first.name}'
              AND a.wait_event_type='Lock' AND b.pid=ANY(pg_blocking_pids(a.pid)))::text;""") == "true"
            if blocked:
                break
            assert second.process.poll() is None, "second transaction exited before barrier"
            time.sleep(0.04)
        assert blocked, "second transaction never waited on first (race not exercised)"
        first.send("COMMIT;\n\\echo FIRST_DONE")
        first.marker("FIRST_DONE")
        first.finish()
        if not second_error:
            second.marker("SECOND_DONE")
        second.finish(second_error)
    finally:
        first.close()
        second.close()


def exercise(db, label, test):
    fixture = Fixture(db)
    try:
        fixture.setup()
        test(fixture)
        print("PASS " + label, flush=True)
    finally:
        fixture.cleanup()


def revoked(f, author=False):
    f.assert_sql(f"NOT EXISTS(SELECT 1 FROM public.responsibility_access WHERE item_id='{f.item}')" if author else
                 f"EXISTS(SELECT 1 FROM public.responsibility_access WHERE item_id='{f.item}' AND visibility='private' AND selected_member_ids='{{}}'::uuid[] AND assignee_id IS NULL)")
    f.assert_hidden(f.owner if author else f.recipient)
    f.assert_hidden(f.outsider)
    f.assert_sql(f"EXISTS(SELECT 1 FROM public.items WHERE id='{f.item}' AND user_id='{f.adult}')")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--container", default="supabase_db_renewly")
    parser.add_argument("--repeat", type=int, default=2, choices=range(1, 11))
    args = parser.parse_args()
    db = Database(args.container)
    db.run("SELECT 'public.set_item_access(uuid,uuid,text,uuid[],uuid)'::regprocedure;")
    count = 0
    for iteration in range(args.repeat):
        for author in (False, True):
            for grant_first in (False, True):
                def test(f, author=author, grant_first=grant_first):
                    revoke = f.revoke(f.adult if author else f.recipient)
                    grant = f.grant(visibility="household" if author else "selected")
                    race(db, grant if grant_first else revoke, revoke if grant_first else grant,
                         None if grant_first else ("42501" if author else "23514"))
                    revoked(f, author)
                    # Fixture-only reactivation must not resurrect the removed grant.
                    user = f.adult if author else f.recipient
                    db.run(f"UPDATE public.household_members SET status='active' WHERE household_id='{f.home}' AND user_id='{user}';")
                    f.assert_hidden(f.owner if author else f.recipient)
                exercise(db, f"{iteration+1}: {'author' if author else 'recipient'} revoke / grant, grant_first={grant_first}", test)
                count += 1
        for deleted in ("recipient", "adult", "owner"):
            for grant_first in (False, True):
                def test(f, deleted=deleted, grant_first=grant_first):
                    erase, grant = f.erase(getattr(f, deleted)), f.grant()
                    race(db, grant if grant_first else erase, erase if grant_first else grant,
                         None if grant_first else ("23514" if deleted == "recipient" else "42501"))
                    user = getattr(f, deleted)
                    f.assert_sql(f"NOT EXISTS(SELECT 1 FROM auth.users WHERE id='{user}') AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE id='{user}') AND NOT EXISTS(SELECT 1 FROM public.household_members WHERE user_id='{user}')")
                    if deleted == "recipient":
                        revoked(f)
                        f.assert_sql(f"NOT EXISTS(SELECT 1 FROM public.items WHERE id='{f.personal}')")
                    elif deleted == "adult":
                        f.assert_sql(f"NOT EXISTS(SELECT 1 FROM public.items WHERE id='{f.item}') AND NOT EXISTS(SELECT 1 FROM public.responsibility_access WHERE item_id='{f.item}')")
                        f.assert_hidden(f.owner)
                    else:
                        for table in ("households", "household_members", "spaces", "responsibility_access", "permission_events"):
                            column = "id" if table == "households" else "household_id"
                            f.assert_sql(f"NOT EXISTS(SELECT 1 FROM public.{table} WHERE {column}='{f.home}')")
                        f.assert_sql(f"EXISTS(SELECT 1 FROM public.items WHERE id='{f.item}') AND EXISTS(SELECT 1 FROM public.items WHERE id='{f.personal}') AND NOT EXISTS(SELECT 1 FROM public.items WHERE id='{f.owner_item}')")
                        f.assert_hidden(f.recipient)
                    f.assert_hidden(f.outsider)
                exercise(db, f"{iteration+1}: {deleted} account erasure / grant, grant_first={grant_first}", test)
                count += 1

        def selected_race(f):
            race(db, f.grant(), f.grant(f.other))
            f.assert_sql(f"EXISTS(SELECT 1 FROM public.responsibility_access WHERE item_id='{f.item}' AND selected_member_ids=ARRAY['{f.other}']::uuid[] AND assignee_id IS NULL)")
            f.assert_hidden(f.recipient)
            f.assert_hidden(f.outsider)
            assert db.run("BEGIN;" + f.actor(f.other) + f"SELECT public.can_read_household_item('{f.item}'); ROLLBACK;") == "t"
        exercise(db, f"{iteration+1}: competing selected grants, last serialized grant wins", selected_race)
        count += 1

    def constraints(f):
        for mutation in (f"DELETE FROM public.household_members WHERE household_id='{f.home}' AND user_id='{f.owner}';",
                         f"UPDATE public.household_members SET status='revoked' WHERE household_id='{f.home}' AND user_id='{f.owner}';",
                         f"UPDATE public.household_members SET role='adult' WHERE household_id='{f.home}' AND user_id='{f.owner}';"):
            # Reaching the marker proves the deferred mutation itself succeeded;
            # rejection occurs at real COMMIT, not SET CONSTRAINTS IMMEDIATE.
            result = db.run("BEGIN;" + mutation + "\n\\echo DEFERRED_MUTATION_DONE\nCOMMIT;", error="23503")
            assert "DEFERRED_MUTATION_DONE" in result
            f.assert_sql(f"EXISTS(SELECT 1 FROM public.household_members WHERE household_id='{f.home}' AND user_id='{f.owner}' AND role='owner' AND status='active')")
        db.run(f"BEGIN; INSERT INTO public.household_members(household_id,user_id,role,status) VALUES ('{f.home}','{f.outsider}','owner','active'); COMMIT;", error="23505")
        missing = str(uuid.uuid4())
        db.run(f"BEGIN; INSERT INTO public.households(id,name,owner_id) VALUES ('{missing}','Missing membership','{f.owner}'); COMMIT;", error="23503")
        f.assert_sql(f"NOT EXISTS(SELECT 1 FROM public.households WHERE id='{missing}')")
    exercise(db, "deferred owner delete/revoke/demotion and missing owner fail at COMMIT; second owner rejected", constraints)
    count += 1
    print(f"PASS {count} cases; repeat={args.repeat}; own fixtures cleaned; no database reset")


if __name__ == "__main__":
    main()
