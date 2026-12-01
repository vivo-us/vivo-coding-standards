// @module-tag unit
// @module-tag platform
import { readdirSync, readFileSync } from "node:fs";
import type { RouteObject } from "react-router";
import { describe, expect, it } from "vitest";
import { routes } from "./router";
import path from "node:path";

// The server answers these prefixes itself, case-insensitively, so a page
// under one could never load. Read from the server's source, the one list.
const serverUi = readFileSync(
  path.resolve(import.meta.dirname, "../../../exampleo/src/utils/ui.ts"),
  "utf8"
);
const RESERVED = [
  ...(
    /RESERVED_PREFIXES[^=]*=\s*\[([^\]]*)\]/.exec(serverUi)?.[1] ?? ""
  ).matchAll(/"([^"]+)"/g),
].map((m) => m[1].toLowerCase());

const paths = (list: RouteObject[], parent = ""): string[] =>
  list.flatMap((route) => {
    const own = route.path
      ? route.path.startsWith("/")
        ? route.path
        : `${parent.replace(/\/$/, "")}/${route.path}`
      : parent;
    return [own, ...paths(route.children ?? [], own)];
  });

const reserved = (urlPath: string) =>
  RESERVED.some(
    (prefix) =>
      urlPath.toLowerCase() === prefix ||
      urlPath.toLowerCase().startsWith(`${prefix}/`)
  );

describe("the UI's routes", () => {
  it("reads the server's reserved prefixes", () => {
    expect(RESERVED).toContain("/v1");
  });

  it("stay clear of the server's reserved prefixes", () => {
    expect(paths(routes).filter(reserved)).toEqual([]);
  });

  it("put no public file under one either", () => {
    const files = readdirSync(
      path.resolve(import.meta.dirname, "../../public")
    );
    expect(files.map((f) => `/${f}`).filter(reserved)).toEqual([]);
  });
});
