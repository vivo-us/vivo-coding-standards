import type { Project } from "@exampleo-io/sdk";
import { Badge } from "@kosmeo-ui/react";

const STATUS = {
  reachable: { variant: "success", label: "Reachable" },
  unreachable: { variant: "danger", label: "Unreachable" },
  blocked: { variant: "warning", label: "Blocked" },
} as const;

/** The worker's last check of the homepage; it checks a new URL within a minute or so. */
export const HomepageStatusBadge = ({ project }: { project: Project }) => {
  if (!project.homepageUrl) return null;
  if (!project.homepageStatus) {
    return (
      <Badge variant="light" subtle>
        Not checked yet
      </Badge>
    );
  }
  const { variant, label } = STATUS[project.homepageStatus];
  return (
    <Badge variant={variant} subtle>
      {label}
    </Badge>
  );
};
