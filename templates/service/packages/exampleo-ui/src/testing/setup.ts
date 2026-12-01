import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { resetSockets } from "./socket";
import { afterEach, vi } from "vitest";
import { resetTereo } from "./tereo";

// Every test runs against these stand-ins: Tereo's sign-in (a signed-in user,
// an axios instance whose answers each test sets) and the socket.
vi.mock("@tereo-io/react", () => import("./tereo"));
vi.mock("socket.io-client", () => import("./socket"));

afterEach(() => {
  cleanup();
  resetTereo();
  resetSockets();
  localStorage.clear();
});
