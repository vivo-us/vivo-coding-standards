import { defineList } from "../../../../../utils/cursor.js";
import { z } from "zod";

export const activityList = defineList({
  // Ids are UUIDv7, so id order is creation order.
  sortFields: { createdAt: "id" },
  defaultSort: "createdAt",
});

export const ListActivityQuerySchema = z.object(activityList.query);
