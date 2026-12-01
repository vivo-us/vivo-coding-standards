// Every projects query starts with "projects", so a change can invalidate the
// lists and one project's detail by prefix.
export const projectKeys = {
  all: ["projects"] as const,
  lists: () => [...projectKeys.all, "list"] as const,
  detail: (projectId: string) =>
    [...projectKeys.all, "detail", projectId] as const,
};
