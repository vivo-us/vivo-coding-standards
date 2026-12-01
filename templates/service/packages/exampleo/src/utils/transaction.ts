import { AsyncLocalStorage } from "node:async_hooks";
import type { Prisma } from "./db/prisma.js";
import { prisma } from "./db/prisma.js";

const scope = new AsyncLocalStorage<true>();

export const inTransaction = (): boolean => scope.getStore() === true;

export const withTransaction = <T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> => prisma.$transaction((tx) => scope.run(true, () => fn(tx)));
