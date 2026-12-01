import { projectKeys } from "@/features/projects/api/keys";
import { projectRoom, useRealtime } from "@/lib/realtime";
import type { RealtimeMessage } from "@exampleo-io/sdk";

const invalidates = (message: RealtimeMessage) =>
  message.type === "project.changed"
    ? [projectKeys.lists(), projectKeys.detail(message.id)]
    : [];

/** Keeps the project lists current: every change in the organization arrives in its room. */
export const useLiveProjectList = () => useRealtime({ invalidates });

/** Keeps one project current, through its own room. */
export const useLiveProject = (projectId: string) =>
  useRealtime({ room: projectRoom(projectId), invalidates });
