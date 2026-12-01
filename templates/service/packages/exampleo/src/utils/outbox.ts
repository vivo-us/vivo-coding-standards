import type { AuditLogEntryInput, EmitEventParams } from "@tereo-io/sdk";
import type { ExampleoEventType } from "@exampleo-io/sdk";
import type { Prisma } from "./db/prisma.js";
import { getTereo } from "./tereo.js";

export type AuditEntry = Omit<AuditLogEntryInput, "idempotencyKey">;

export type ExampleoEvent = Omit<
  EmitEventParams,
  "eventType" | "idempotencyKey"
> & { eventType: ExampleoEventType };

export const audit = (tx: Prisma.TransactionClient, entry: AuditEntry) =>
  getTereo().outbox.audit(tx, entry);

export const emit = (tx: Prisma.TransactionClient, event: ExampleoEvent) =>
  getTereo().outbox.emit(tx, event);
