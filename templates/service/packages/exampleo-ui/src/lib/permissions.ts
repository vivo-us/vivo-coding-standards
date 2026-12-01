// The server's permissions (src/definitions/tereoDeclaration.ts). The UI gates
// on the same one the API requires and still handles the API's 403.
export const PERMISSIONS = {
  projectsRead: "exampleo.projects.read",
  projectsWrite: "exampleo.projects.write",
  projectsArchive: "exampleo.projects.archive",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
