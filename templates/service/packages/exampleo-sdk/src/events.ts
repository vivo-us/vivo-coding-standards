export const EVENT_TYPES = [
  "exampleo.project.created",
  "exampleo.project.updated",
  "exampleo.project.archived",
  "exampleo.project.restored",
] as const;

export type ExampleoEventType = (typeof EVENT_TYPES)[number];
