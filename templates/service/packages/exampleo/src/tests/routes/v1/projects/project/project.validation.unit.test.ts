// @module-tag unit
// @module-tag projects
import { describe, expect, it } from "vitest";
import {
  ProjectParamsSchema,
  UpdateProjectSchema,
} from "../../../../../routes/v1/projects/project/schemas.js";

describe("ProjectParamsSchema", () => {
  it.each([
    ["01937c5e-8f2a-7b3c-9d4e-5f6a7b8c9d0e", true],
    ["not-a-uuid", false],
    ["", false],
  ])("%s → valid: %s", (projectId, valid) => {
    expect(ProjectParamsSchema.safeParse({ projectId }).success).toBe(valid);
  });
});

describe("UpdateProjectSchema", () => {
  it.each([
    [{ name: "Renamed" }, true],
    [{ description: null }, true],
    [{ name: "Renamed", description: "Text" }, true],
    [{}, false],
    [{ name: "" }, false],
    [{ archivedAt: null }, false],
  ])("%j → valid: %s", (body, valid) => {
    expect(UpdateProjectSchema.safeParse(body).success).toBe(valid);
  });
});
