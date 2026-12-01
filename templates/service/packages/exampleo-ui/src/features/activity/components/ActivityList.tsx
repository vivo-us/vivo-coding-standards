import { useLiveActivity } from "@/features/activity/hooks/useLiveActivity";
import { useActivity } from "@/features/activity/api/useActivity";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import type { ProjectActivity } from "@exampleo-io/sdk";
import { ErrorNotice } from "@/components/ErrorNotice";
import { formatDate } from "@/utils/formatDate";
import { toApiError } from "@/lib/api";
import { useMe } from "@/lib/auth";
import "./styles.css";
import {
  Badge,
  BorderedSection,
  EmptyState,
  Spinner,
  Table,
  type TableColumn,
} from "@kosmeo-ui/react";

const ACTIONS = {
  created: { label: "Created", variant: "success" },
  updated: { label: "Updated", variant: "primary" },
  archived: { label: "Archived", variant: "warning" },
  restored: { label: "Restored", variant: "secondary" },
} as const;

export const ActivityList = ({ projectId }: { projectId: string }) => {
  const me = useMe();
  const activity = useActivity(projectId);
  useLiveActivity(projectId);

  // Users live in Tereo; the activity has their ids only.
  const columns: TableColumn<ProjectActivity>[] = [
    {
      title: "What",
      cellElement: (row) => (
        <Badge variant={ACTIONS[row.action].variant} subtle>
          {ACTIONS[row.action].label}
        </Badge>
      ),
    },
    {
      title: "Who",
      cellElement: (row) =>
        row.userId === me.id ? (
          "You"
        ) : (
          <code className="ex-user-id">{row.userId}</code>
        ),
    },
    { title: "When", cellElement: (row) => formatDate(row.createdAt) },
  ];

  return (
    <BorderedSection title="Activity">
      <ErrorNotice error={activity.error && toApiError(activity.error)} />
      {activity.isLoading ? (
        <Spinner />
      ) : activity.data.length === 0 && !activity.error ? (
        <EmptyState>No activity yet.</EmptyState>
      ) : (
        <Table columns={columns} rows={activity.data} rowKey={(r) => r.id} />
      )}
      <LoadMoreButton
        hasMore={activity.hasMore}
        isLoading={activity.isLoadingMore}
        onClick={activity.loadMore}
      />
    </BorderedSection>
  );
};
