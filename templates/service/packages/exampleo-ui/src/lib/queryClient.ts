import { QueryClient } from "@tanstack/react-query";

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      // Live updates say when data changed; no refetch on every focus.
      queries: { retry: 1, refetchOnWindowFocus: false },
    },
  });
