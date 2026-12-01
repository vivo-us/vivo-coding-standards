// @module-tag unit
// @module-tag projects
import { describe, expect, it } from "vitest";
import {
  CreateProjectSchema,
  ListProjectsQuerySchema,
} from "../../../../routes/v1/projects/schemas.js";

describe("CreateProjectSchema", () => {
  it.each([
    [{ name: "Apollo" }, true],
    [{ name: "  Apollo  " }, true],
    [{ name: "Apollo", description: null }, true],
    [{ name: "Apollo", description: "x".repeat(2000) }, true],
    [{}, false],
    [{ name: "" }, false],
    [{ name: "   " }, false],
    [{ name: "x".repeat(256) }, false],
    [{ name: "Apollo", description: "x".repeat(2001) }, false],
    [{ name: "Apollo", organizationId: "a" }, false],
    [{ name: "Apollo", homepageUrl: "https://example.com/" }, true],
    [{ name: "Apollo", homepageUrl: "http://10.0.0.1/" }, false],
    [{ name: "Apollo", homepageUrl: "file:///etc/passwd" }, false],
    [{ name: "Apollo", apiToken: "" }, false],
  ])("%j → valid: %s", (body, valid) => {
    expect(CreateProjectSchema.safeParse(body).success).toBe(valid);
  });

  it("trims the name and defaults the description to null", () => {
    expect(CreateProjectSchema.parse({ name: " Apollo " })).toEqual({
      name: "Apollo",
      description: null,
      homepageUrl: null,
      apiToken: null,
    });
  });
});

describe("ListProjectsQuerySchema", () => {
  it.each([
    [{}, true],
    [{ limit: "200", sortDir: "asc", includeArchived: "true" }, true],
    [{ sort: "name" }, true],
    [{ limit: "0" }, false],
    [{ limit: "201" }, false],
    [{ sort: "homepageUrl" }, false],
    [{ sortDir: "sideways" }, false],
    [{ includeArchived: "yes" }, false],
  ])("%j → valid: %s", (query, valid) => {
    expect(ListProjectsQuerySchema.safeParse(query).success).toBe(valid);
  });

  it('reads includeArchived "false" as false', () => {
    expect(
      ListProjectsQuerySchema.parse({ includeArchived: "false" })
        .includeArchived
    ).toBe(false);
  });
});
