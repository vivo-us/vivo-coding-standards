import { useLiveProjectList } from "@/features/projects/hooks/useLiveProjects";
import { useProjects } from "@/features/projects/api/useProjects";
import { HomepageStatusBadge } from "./HomepageStatusBadge";
import { CreateProjectModal } from "./CreateProjectModal";
import { ErrorNotice } from "@/components/ErrorNotice";
import { PERMISSIONS } from "@/lib/permissions";
import { formatDate } from "@/utils/formatDate";
import type { Project } from "@exampleo-io/sdk";
import { useAuth } from "@tereo-io/react";
import { toApiError } from "@/lib/api";
import { Link } from "react-router";
import { useState } from "react";
import "./styles.css";
import {
  Badge,
  InfiniteScroll,
  TableCellLink,
  type InfiniteScrollMenu,
  type TableColumn,
} from "@kosmeo-ui/react";

// The sorts and filters GET /v1/projects allows (standards 5.15). The
// "Archived" option is sent as `includeArchived`, a parameter of its own.
const MENU: InfiniteScrollMenu = {
  title: "Projects",
  titleAs: "h1",
  filters: [
    { type: "SEARCH", title: "Name", dataKey: "name" },
    {
      type: "SELECT",
      title: "Archived",
      dataKey: "includeArchived",
      options: [{ id: "true", name: "Show archived", selected: false }],
    },
  ],
  sort: {
    sortDataKeys: [
      { dataKey: "createdAt", displayName: "Created", selected: true },
      { dataKey: "name", displayName: "Name", selected: false },
    ],
    sortDirection: "desc",
  },
};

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
  const [creating, setCreating] = useState(false);
  const list = useProjects();
  useLiveProjectList();

  return (
    <>
      <ErrorNotice error={list.error && toApiError(list.error)} />
      <InfiniteScroll<Project>
        menu={MENU}
        columns={COLUMNS}
        data={list.data}
        hasMore={list.hasMore}
        isLoading={list.isLoading}
        isLoadingMore={list.isLoadingMore}
        onQueryChange={list.onQueryChange}
        onLoadMore={list.loadMore}
        onReload={list.reload}
        onAddNew={
          hasPermission(PERMISSIONS.projectsWrite)
            ? () => setCreating(true)
            : undefined
        }
        emptyMessage="No projects yet."
        hideSelectColumn
      />
      {creating && <CreateProjectModal onClose={() => setCreating(false)} />}
    </>
  );
};
