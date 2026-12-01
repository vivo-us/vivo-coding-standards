import { useLiveProjectList } from "@/features/projects/hooks/useLiveProjects";
import { useProjects } from "@/features/projects/api/useProjects";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { HomepageStatusBadge } from "./HomepageStatusBadge";
import { CreateProjectModal } from "./CreateProjectModal";
import { ErrorNotice } from "@/components/ErrorNotice";
import { PageSpinner } from "@/components/PageSpinner";
import { PERMISSIONS } from "@/lib/permissions";
import { formatDate } from "@/utils/formatDate";
import type { Project } from "@exampleo-io/sdk";
import { useAuth } from "@tereo-io/react";
import { Link } from "react-router";
import { useState } from "react";
import "./styles.css";
import {
  Badge,
  Button,
  Checkbox,
  EmptyState,
  Row,
  SectionHeader,
  Table,
  TableCellLink,
  type TableColumn,
} from "@kosmeo-ui/react";

const COLUMNS: TableColumn<Project>[] = [
  {
    title: "Name",
    cellElement: (project) => (
      <TableCellLink as={Link} to={`/projects/${project.id}`}>
        {project.name}
      </TableCellLink>
    ),
  },
  {
    title: "Homepage",
    cellElement: (project) => <HomepageStatusBadge project={project} />,
  },
  {
    title: "Status",
    cellElement: (project) =>
      project.archivedAt ? (
        <Badge variant="warning">Archived</Badge>
      ) : (
        <Badge variant="success" subtle>
          Active
        </Badge>
      ),
  },
  { title: "Updated", cellElement: (project) => formatDate(project.updatedAt) },
];

export const ProjectsList = () => {
  const { hasPermission } = useAuth();
  const [includeArchived, setIncludeArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const list = useProjects({ includeArchived });
  useLiveProjectList();

  return (
    <>
      <SectionHeader
        as="h1"
        title="Projects"
        actions={
          <Row size="md" align="center">
            <Checkbox
              label="Show archived"
              labelLocation="right"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
            />
            {hasPermission(PERMISSIONS.projectsWrite) && (
              <Button onClick={() => setCreating(true)}>New project</Button>
            )}
          </Row>
        }
      />
      <ErrorNotice error={list.error} />
      {list.isLoading ? (
        <PageSpinner />
      ) : list.items.length === 0 && !list.error ? (
        <EmptyState layout="block">No projects yet.</EmptyState>
      ) : (
        <Table
          columns={COLUMNS}
          rows={list.items}
          rowKey={(project) => project.id}
          hover
        />
      )}
      <LoadMoreButton
        hasMore={list.hasMore}
        isLoading={list.isLoadingMore}
        onClick={list.loadMore}
      />
      {creating && <CreateProjectModal onClose={() => setCreating(false)} />}
    </>
  );
};
