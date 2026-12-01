import { ProjectDetails } from "@/features/projects";
import { ActivityList } from "@/features/activity";
import { NotFound } from "@/components/NotFound";
import { useParams } from "react-router";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One project with its activity: two features, composed here. */
export const ProjectRoute = () => {
  const { projectId = "" } = useParams();
  if (!UUID.test(projectId)) return <NotFound what="project" />;
  return (
    <ProjectDetails projectId={projectId}>
      <ActivityList projectId={projectId} />
    </ProjectDetails>
  );
};
