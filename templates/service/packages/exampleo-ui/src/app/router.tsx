import { Callback, SignedOut } from "@/features/auth";
import { NotFound } from "@/components/NotFound";
import { AppLayout } from "./layouts/AppLayout";
import { AuthGate } from "./AuthGate";
import {
  createBrowserRouter,
  Navigate,
  RouterProvider,
  type RouteObject,
} from "react-router";

// Every path stays clear of the server's reserved prefixes
// (routes.test.tsx checks them against packages/exampleo/src/utils/ui.ts).
export const routes: RouteObject[] = [
  { path: "/callback", element: <Callback /> },
  { path: "/signed-out", element: <SignedOut /> },
  {
    path: "/",
    element: (
      <AuthGate>
        <AppLayout />
      </AuthGate>
    ),
    children: [
      { index: true, element: <Navigate to="/projects" replace /> },
      {
        path: "projects",
        lazy: async () => ({
          Component: (await import("./routes/ProjectsRoute")).ProjectsRoute,
        }),
      },
      {
        path: "projects/:projectId",
        lazy: async () => ({
          Component: (await import("./routes/ProjectRoute")).ProjectRoute,
        }),
      },
      { path: "*", element: <NotFound /> },
    ],
  },
];

const router = createBrowserRouter(routes);

export const AppRouter = () => <RouterProvider router={router} />;
