import { useInfiniteQuery, type QueryKey } from "@tanstack/react-query";
import { toApiError, useExampleoApi, type ApiError } from "@/lib/api";
import type { Page } from "@exampleo-io/sdk";
import { useMemo } from "react";

export type ListParams = Record<string, string | number | boolean | undefined>;

interface CursorListOptions {
  /** The list's query key; the params are appended to it. */
  queryKey: QueryKey;
  path: string;
  params?: ListParams;
  limit?: number;
  enabled?: boolean;
}

/**
 * A cursor-paginated list (`{ data, hasMore, limit, nextCursor }`), a page at
 * a time: `loadMore` fetches the next page with the last page's cursor.
 */
export const useCursorList = <T extends { id: string }>({
  queryKey,
  path,
  params = {},
  limit = 25,
  enabled = true,
}: CursorListOptions) => {
  const api = useExampleoApi();
  const query = useInfiniteQuery({
    queryKey: [...queryKey, params],
    enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      try {
        const res = await api.get<Page<T>>(path, {
          signal,
          params: {
            ...Object.fromEntries(
              Object.entries(params).filter(([, v]) => v !== undefined)
            ),
            limit,
            ...(pageParam && { cursor: pageParam }),
          },
        });
        return res.data;
      } catch (err) {
        throw toApiError(err);
      }
    },
    getNextPageParam: (last) =>
      last.hasMore && last.nextCursor ? last.nextCursor : undefined,
  });

  // A row that moved between two page loads can come back on the next page.
  const items = useMemo(() => {
    const seen = new Set<string>();
    return (query.data?.pages ?? [])
      .flatMap((page) => page.data)
      .filter((item) => !seen.has(item.id) && !!seen.add(item.id));
  }, [query.data]);

  return {
    items,
    isLoading: query.isLoading,
    isLoadingMore: query.isFetchingNextPage,
    error: (query.error as ApiError | null) ?? null,
    hasMore: query.hasNextPage,
    loadMore: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) {
        void query.fetchNextPage();
      }
    },
  };
};
