import { activityKeys } from "@/features/activity/api/useActivity";
import { projectRoom, useRealtime } from "@/lib/realtime";

/** Every change to the project adds a row to its activity. */
export const useLiveActivity = (projectId: string) =>
  useRealtime({
    room: projectRoom(projectId),
    invalidates: (message) =>
      message.type === "project.changed" && message.id === projectId
        ? [activityKeys.project(projectId)]
        : [],
  });
