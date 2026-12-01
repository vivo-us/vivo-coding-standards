// @module-tag int
// @module-tag projects
// @module-tag job
// @module-tag security
import { TEST_ORGANIZATION_ID } from "../support/pure/testClients.js";
import { runHomepageCheck } from "../../jobs/homepageCheck.js";
import { prisma } from "../../utils/db/prisma.js";
import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

describe("runHomepageCheck", () => {
  it("marks a homepage on a blocked address without fetching it", async () => {
    const actor = randomUUID();
    // Written past the API's own check, as a URL saved before a rule tightened.
    const project = await prisma.project.create({
      data: {
        organizationId: TEST_ORGANIZATION_ID,
        name: `Homepage ${randomUUID()}`,
        homepageUrl: "http://169.254.169.254/latest/meta-data",
        createdBy: actor,
        updatedBy: actor,
      },
    });

    for (let i = 0; i < 10; i++) {
      const row = await prisma.project.findUniqueOrThrow({
        where: { id: project.id },
      });
      if (row.homepageStatus) break;
      await runHomepageCheck();
    }

    const checked = await prisma.project.findUniqueOrThrow({
      where: { id: project.id },
    });
    expect(checked.homepageStatus).toBe("blocked");
    expect(checked.homepageCheckedAt).not.toBeNull();
  });
});
