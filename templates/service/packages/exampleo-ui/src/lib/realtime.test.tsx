// @module-tag unit
// @module-tag realtime
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { projectRoom, RealtimeProvider, useRealtime } from "./realtime";
import { act, render, renderHook } from "@testing-library/react";
import { refreshTokens, setTokens } from "@/testing/tereo";
import { describe, expect, it, vi } from "vitest";
import { sockets } from "@/testing/socket";
import type { ReactNode } from "react";

const PROJECT_ID = "0193b000-0000-7000-8000-000000000001";

const setup = () => {
  const queryClient = new QueryClient();
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <RealtimeProvider>{children}</RealtimeProvider>
    </QueryClientProvider>
  );
  return { queryClient, invalidate, wrapper };
};

const subscribeToProject = () => ({
  room: projectRoom(PROJECT_ID),
  invalidates: (message: { id: string }) => [["projects", message.id]],
});

describe("useRealtime", () => {
  it("opens one WebSocket-only socket for the tab, however many screens subscribe", () => {
    const { wrapper } = setup();
    renderHook(
      () => {
        useRealtime(subscribeToProject());
        useRealtime(subscribeToProject());
        return useRealtime();
      },
      { wrapper }
    );
    expect(sockets).toHaveLength(1);
    expect(sockets[0].options).toMatchObject({
      path: "/ws",
      transports: ["websocket"],
    });
  });

  it("reports the socket's status", () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useRealtime(), { wrapper });
    expect(result.current).toBe("offline");
    act(() => sockets[0].serverConnect());
    expect(result.current).toBe("live");
    act(() => sockets[0].serverDisconnect("transport close"));
    expect(result.current).toBe("connecting");
  });

  it("joins a subscriber's room once connected, and leaves it when the screen goes", () => {
    const { wrapper } = setup();
    const { rerender } = renderHook(
      ({ shown }) => useRealtime(shown ? subscribeToProject() : undefined),
      { wrapper, initialProps: { shown: true } }
    );
    act(() => sockets[0].serverConnect());
    expect(sockets[0].emitted).toContainEqual([
      "subscribe",
      `project:${PROJECT_ID}`,
      expect.any(Function),
    ]);
    rerender({ shown: false });
    expect(sockets[0].emitted).toContainEqual([
      "unsubscribe",
      `project:${PROJECT_ID}`,
      expect.any(Function),
    ]);
  });

  it("invalidates the queries a message names", () => {
    const { wrapper, invalidate } = setup();
    renderHook(() => useRealtime(subscribeToProject()), { wrapper });
    act(() => sockets[0].serverConnect());
    invalidate.mockClear();
    act(() =>
      sockets[0].fire("message", { type: "project.changed", id: PROJECT_ID })
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["projects", PROJECT_ID],
    });
  });

  it("invalidates every active query on a reconnect, since nothing is replayed", () => {
    const { wrapper, invalidate } = setup();
    renderHook(() => useRealtime(), { wrapper });
    act(() => sockets[0].serverConnect());
    expect(invalidate).not.toHaveBeenCalled();
    act(() => sockets[0].serverDisconnect("transport close"));
    act(() => sockets[0].serverConnect());
    expect(invalidate).toHaveBeenCalledWith({ type: "active" });
  });

  it("sends the current access token, renewed when it is about to expire", async () => {
    const { wrapper } = setup();
    renderHook(() => useRealtime(), { wrapper });
    expect(await sockets[0].auth()).toEqual({ token: "access-1" });

    setTokens({
      access_token: "access-1",
      token_type: "Bearer",
      expires_in: 3600,
      scope: "openid",
      expiresAt: Date.now() + 1000,
    });
    expect(await sockets[0].auth()).toEqual({ token: "access-renewed" });
    expect(refreshTokens).toHaveBeenCalledOnce();
  });

  it("reconnects after the server closes the socket, as it does when a token expires", () => {
    const { wrapper } = setup();
    renderHook(() => useRealtime(), { wrapper });
    act(() => sockets[0].serverConnect());
    act(() => sockets[0].serverDisconnect("io server disconnect"));
    expect(sockets[0].connects).toBe(1);
  });

  it("fails outside the provider", () => {
    const Probe = () => {
      useRealtime();
      return null;
    };
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/outside RealtimeProvider/);
  });
});
