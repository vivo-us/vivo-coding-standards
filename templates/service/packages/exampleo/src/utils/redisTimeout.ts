export const REDIS_COMMAND_TIMEOUT_MS = 1000;

export class RedisTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Redis did not answer within ${timeoutMs} ms`);
    this.name = "RedisTimeoutError";
  }
}

/**
 * `command`, or a RedisTimeoutError once it has taken `timeoutMs`. The shared
 * client queues commands while it reconnects and would wait forever; the
 * bound is per call because the Tereo SDK shares the client.
 */
export const withinRedisTimeout = <T>(
  command: Promise<T>,
  timeoutMs = REDIS_COMMAND_TIMEOUT_MS
): Promise<T> => {
  command.catch(() => undefined);
  let timer: NodeJS.Timeout | undefined;
  const timedOut = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new RedisTimeoutError(timeoutMs)),
      timeoutMs
    );
  });
  return Promise.race([command, timedOut]).finally(() => clearTimeout(timer));
};
