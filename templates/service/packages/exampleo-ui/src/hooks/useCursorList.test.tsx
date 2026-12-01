// @module-tag unit
// @module-tag platform
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { answer, requests } from "@/testing/tereo";
import { useCursorList } from "./useCursorList";
import { describe, expect, it } from "vitest";
import { page } from "@/testing/fixtures";
import type { ReactNode } from "react";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

describe("useCursorList", () => {
  it("loads the next page with the last page's cursor", async () => {
    answer((req) =>
      req.params.cursor === "c2"
        ? { status: 200, data: page([{ id: "b" }]) }
        : { status: 200, data: page([{ id: "a" }], "c2") }
    );
    const { result } = renderHook(
      () =>
        useCursorList<{ id: string }>({
          queryKey: ["things"],
          path: "/v1/things",
          params: { includeArchived: true, skipped: undefined },
        }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.items).toEqual([{ id: "a" }]));
    expect(result.current.hasMore).toBe(true);
    expect(requests[0].params).toEqual({ includeArchived: true, limit: 25 });

    act(() => result.current.loadMore());
    await waitFor(() =>
      expect(result.current.items).toEqual([{ id: "a" }, { id: "b" }])
    );
    expect(requests[1].params).toMatchObject({ cursor: "c2" });
    expect(result.current.hasMore).toBe(false);
  });

  it("drops a row a later page repeats", async () => {
    answer((req) =>
      req.params.cursor
        ? { status: 200, data: page([{ id: "a" }, { id: "b" }]) }
        : { status: 200, data: page([{ id: "a" }], "c2") }
    );
    const { result } = renderHook(
      () => useCursorList<{ id: string }>({ queryKey: ["t"], path: "/t" }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.hasMore).toBe(true));
    act(() => result.current.loadMore());
    await waitFor(() =>
      expect(result.current.items.map((i) => i.id)).toEqual(["a", "b"])
    );
  });

  it("gives the server's error", async () => {
    answer(() => ({
      status: 403,
      data: { error: "forbidden", error_description: "Requires read" },
    }));
    const { result } = renderHook(
      () => useCursorList<{ id: string }>({ queryKey: ["t"], path: "/t" }),
      { wrapper }
    );
    await waitFor(() =>
      expect(result.current.error).toMatchObject({
        status: 403,
        code: "forbidden",
      })
    );
  });
});
