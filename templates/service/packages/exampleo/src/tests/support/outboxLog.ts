import { prisma } from "../../utils/db/prisma.js";

// The reaper deletes an outbox row once Tereo has taken it, so tests read a
// copy: every insert, with the transaction that made it.
export const installOutboxLog = async (): Promise<void> => {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "core"."test_outbox_log" (
      "id" UUID PRIMARY KEY,
      "destination" VARCHAR(64) NOT NULL,
      "payload" JSONB NOT NULL,
      "xid" TEXT NOT NULL,
      "logged_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
  await prisma.$executeRawUnsafe(`
    CREATE OR REPLACE FUNCTION "core"."test_outbox_log_insert"() RETURNS trigger AS $$
    BEGIN
      INSERT INTO "core"."test_outbox_log" ("id", "destination", "payload", "xid")
      VALUES (NEW."id", NEW."destination", NEW."payload", (txid_current() % 4294967296)::text);
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql`);
  await prisma.$executeRawUnsafe(
    `DROP TRIGGER IF EXISTS "test_outbox_log" ON "core"."core_outbox"`
  );
  await prisma.$executeRawUnsafe(`
    CREATE TRIGGER "test_outbox_log" AFTER INSERT ON "core"."core_outbox"
    FOR EACH ROW EXECUTE FUNCTION "core"."test_outbox_log_insert"()`);
};

export interface LoggedOutboxRow {
  id: string;
  destination: "audit" | "webhook";
  payload: Record<string, unknown>;
  xid: string;
}

export const outboxRowsFor = (entityId: string): Promise<LoggedOutboxRow[]> =>
  prisma.$queryRaw<LoggedOutboxRow[]>`
    SELECT "id", "destination", "payload", "xid"
    FROM "core"."test_outbox_log"
    WHERE "payload"->>'entityId' = ${entityId}
    ORDER BY "logged_at", "destination"`;

// xmin is the transaction that wrote the row's current version.
export const projectXid = async (id: string): Promise<string> => {
  const [row] = await prisma.$queryRaw<{ xid: string }[]>`
    SELECT xmin::text AS "xid" FROM "exampleo"."projects" WHERE "id" = ${id}::uuid`;
  return row.xid;
};

export const outboxRowPending = async (id: string): Promise<boolean> => {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "core"."core_outbox" WHERE "id" = ${id}::uuid`;
  return rows.length > 0;
};
