import type { ProvisioningDocument } from "@tereo-io/sdk";
import { EVENT_TYPES } from "@exampleo-io/sdk";

export const SERVICE_SLUG = "exampleo";

export const PERMISSIONS = {
  projectsRead: "exampleo.projects.read",
  projectsWrite: "exampleo.projects.write",
  projectsArchive: "exampleo.projects.archive",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const EVENT_DESCRIPTIONS: Record<(typeof EVENT_TYPES)[number], string> = {
  "exampleo.project.created": "A project was created",
  "exampleo.project.updated": "A project was updated",
  "exampleo.project.archived": "A project was archived",
  "exampleo.project.restored": "A project was restored",
};

export const buildTereoDocument = (version: string): ProvisioningDocument => ({
  version,
  service: {
    slug: SERVICE_SLUG,
    name: "Exampleo",
    secretFrom: "EXAMPLEO_CLIENT_SECRET",
    // The outbox reaper sends audit entries and webhook events under these roles.
    access: { roles: ["audit_writer", "webhook_publisher"] },
    permissions: [
      {
        name: PERMISSIONS.projectsRead,
        displayName: "Read projects",
        description: "List and read projects",
        orgAssignable: true,
      },
      {
        name: PERMISSIONS.projectsWrite,
        displayName: "Write projects",
        description: "Create and change projects",
        orgAssignable: true,
      },
      {
        name: PERMISSIONS.projectsArchive,
        displayName: "Archive projects",
        description: "Archive and restore projects",
        orgAssignable: true,
      },
    ],
    systemRoles: [
      {
        name: "exampleo_user",
        displayName: "Exampleo user",
        description: "Reads and changes projects",
        permissions: [PERMISSIONS.projectsWrite],
      },
    ],
    eventTypes: EVENT_TYPES.map((eventType) => ({
      eventType,
      description: EVENT_DESCRIPTIONS[eventType],
      readPermission: PERMISSIONS.projectsRead,
    })),
  },
});
