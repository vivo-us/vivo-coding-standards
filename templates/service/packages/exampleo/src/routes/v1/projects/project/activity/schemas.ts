import { defineList } from "../../../../../utils/cursor.js";
import { z } from "zod";

export const activityList = defineList({
  // Ids are UUIDv7, so id order is creation order.
  sortFields: { createdAt: "id" },
  defaultSort: "createdAt",
  filters: {
    action: {
      operators: ["equals", "in"],
      schema: z.enum(["created", "updated", "archived", "restored"]),
    },
    userId: { operators: ["equals", "in"], schema: z.guid() },
  },
});

export const ListActivityQuerySchema = activityList.schema();
