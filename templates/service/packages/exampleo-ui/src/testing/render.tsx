import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { RealtimeProvider } from "@/lib/realtime";
import { ThemeModeProvider } from "@/lib/theme";
import { ToastContainer } from "react-toastify";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";

interface RenderOptions {
  /** The route pattern the element is mounted at. */
  path?: string;
  /** The URL the test starts at. */
  url?: string;
}

/**
 * Renders a screen as the app would, inside a router, react-query, the
 * socket and the toasts. Links to other routes land on a stub page.
 */
export const renderPage = (
  element: ReactNode,
  { path = "/", url = path }: RenderOptions = {}
) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      { path, element },
      { path: "*", element: <p>Another page</p> },
    ],
    { initialEntries: [url] }
  );
  const view = render(
    <QueryClientProvider client={queryClient}>
      <ThemeModeProvider>
        <RealtimeProvider>
          <RouterProvider router={router} />
        </RealtimeProvider>
        <ToastContainer />
      </ThemeModeProvider>
    </QueryClientProvider>
  );
  return { ...view, queryClient, router };
};
