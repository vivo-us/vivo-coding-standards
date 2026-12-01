import { useLiveProject } from "@/features/projects/hooks/useLiveProjects";
import { useSetArchived } from "@/features/projects/api/mutations";
import { useProject } from "@/features/projects/api/useProject";
import { HomepageStatusBadge } from "./HomepageStatusBadge";
import { ErrorNotice } from "@/components/ErrorNotice";
import { PageSpinner } from "@/components/PageSpinner";
import { EditProjectModal } from "./EditProjectModal";
import { ApiTokenSection } from "./ApiTokenSection";
import { useState, type ReactNode } from "react";
import { NotFound } from "@/components/NotFound";
import { PERMISSIONS } from "@/lib/permissions";
import { formatDate } from "@/utils/formatDate";
import { useNavigate } from "react-router";
import { useAuth } from "@tereo-io/react";
import { toast } from "react-toastify";
import "./styles.css";
import {
  Badge,
  BorderedSection,
  Breadcrumbs,
  Button,
  ConfirmationModal,
  DetailField,
  FormGrid,
  Row,
  SectionHeader,
} from "@kosmeo-ui/react";

interface ProjectDetailsProps {
  projectId: string;
  /** Rendered below the project once it has loaded: its activity. */
  children?: ReactNode;
}

export const ProjectDetails = ({
  projectId,
  children,
}: ProjectDetailsProps) => {
  const { hasPermission } = useAuth();
  const query = useProject(projectId);
  const setArchived = useSetArchived(projectId);
  const [editing, setEditing] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const navigate = useNavigate();
  useLiveProject(projectId);

  if (query.isPending) return <PageSpinner />;
  if (query.error?.status === 404) return <NotFound what="project" />;
  if (query.isError) return <ErrorNotice error={query.error} />;

  const { project } = query.data;
  const archived = !!project.archivedAt;
  const canWrite = hasPermission(PERMISSIONS.projectsWrite);
  const canArchive = hasPermission(PERMISSIONS.projectsArchive);

  const changeArchived = (to: boolean) =>
    setArchived.mutate(
      { archived: to },
      {
        onSuccess: (p) => {
          setConfirmArchive(false);
          toast.success(to ? `Archived ${p.name}` : `Restored ${p.name}`);
        },
        onError: (error) => toast.error(error.message),
      }
    );

  return (
    <>
      <Breadcrumbs
        items={[
          {
            label: "Projects",
            path: "/projects",
            // In-app navigation rather than the link's full page load.
            onClick: (e) => {
              e.preventDefault();
              void navigate("/projects");
            },
          },
          { label: project.name, path: "" },
        ]}
      />
      <SectionHeader
        as="h1"
        title={project.name}
        badges={archived && <Badge variant="warning">Archived</Badge>}
        actions={
          <Row size="sm">
            {canWrite && !archived && (
              <Button onClick={() => setEditing(true)}>Edit</Button>
            )}
            {canArchive &&
              (archived ? (
                <Button
                  variant="secondary"
                  isLoading={setArchived.isPending}
                  onClick={() => changeArchived(false)}
                >
                  Restore
                </Button>
              ) : (
                <Button
                  variant="danger"
                  onClick={() => setConfirmArchive(true)}
                >
                  Archive
                </Button>
              ))}
          </Row>
        }
      />

      <BorderedSection title="Details">
        <FormGrid columns={2}>
          <DetailField label="Description" value={project.description ?? "—"} />
          <DetailField
            label="Homepage"
            value={
              project.homepageUrl ? (
                <span className="ex-homepage">
                  <a
                    href={project.homepageUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {project.homepageUrl}
                  </a>
                  <HomepageStatusBadge project={project} />
                  {project.homepageCheckedAt && (
                    <span className="ex-muted">
                      checked {formatDate(project.homepageCheckedAt)}
                    </span>
                  )}
                </span>
              ) : (
                "—"
              )
            }
          />
          <DetailField label="Created" value={formatDate(project.createdAt)} />
          <DetailField label="Updated" value={formatDate(project.updatedAt)} />
        </FormGrid>
      </BorderedSection>

      <ApiTokenSection project={project} canWrite={canWrite} />

      {children}

      {editing && (
        <EditProjectModal
          current={query.data}
          reload={async () => (await query.refetch()).data}
          onClose={() => setEditing(false)}
        />
      )}
      <ConfirmationModal
        show={confirmArchive}
        handleHide={() => setConfirmArchive(false)}
        handleConfirm={() => changeArchived(true)}
        title={`Archive ${project.name}?`}
        body="An archived project is hidden from the list and can't be changed until it is restored."
        confirmButtonText="Archive"
        isLoading={setArchived.isPending}
      />
    </>
  );
};
