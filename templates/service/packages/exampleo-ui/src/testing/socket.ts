type Listener = (...args: unknown[]) => void;

/** A stand-in for socket.io's client socket that a test drives from the server's side. */
export class FakeSocket {
  connected = false;
  active = true;
  connects = 0;
  readonly emitted: unknown[][] = [];
  private readonly listeners = new Map<string, Listener[]>();

  constructor(readonly options: Record<string, unknown>) {}

  on(event: string, listener: Listener) {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
    return this;
  }

  emit(...args: unknown[]) {
    this.emitted.push(args);
    return this;
  }

  connect() {
    this.connects++;
    return this;
  }

  disconnect() {
    this.connected = false;
    this.fire("disconnect", "io client disconnect");
    return this;
  }

  /** The `auth` the socket would send now: what its callback is given. */
  async auth(): Promise<unknown> {
    const auth = this.options.auth as (send: (data: unknown) => void) => void;
    return new Promise((resolve) => auth(resolve));
  }

  fire(event: string, ...args: unknown[]) {
    for (const listener of this.listeners.get(event) ?? []) listener(...args);
  }

  serverConnect() {
    this.connected = true;
    this.fire("connect");
  }

  serverDisconnect(reason: string) {
    this.connected = false;
    this.fire("disconnect", reason);
  }
}

export const sockets: FakeSocket[] = [];

export const io = (options: Record<string, unknown>) => {
  const socket = new FakeSocket(options);
  sockets.push(socket);
  return socket;
};

export const resetSockets = () => {
  sockets.length = 0;
};
