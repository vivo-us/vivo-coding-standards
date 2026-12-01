import { useUpdateProject } from "@/features/projects/api/mutations";
import { ErrorNotice } from "@/components/ErrorNotice";
import type { Project } from "@exampleo-io/sdk";
import { useId, useState } from "react";
import { toast } from "react-toastify";
import { issueFor } from "@/lib/api";
import "./styles.css";
import {
  Badge,
  BorderedSection,
  Button,
  ConfirmationModal,
  Form,
  Input,
  Modal,
  Row,
} from "@kosmeo-ui/react";

interface ApiTokenSectionProps {
  project: Project;
  canWrite: boolean;
}

/**
 * The project's API token is write-only: the server keeps it sealed and
 * answers only whether one is set, so this shows "Set" or "Not set" and
 * offers to replace or clear it, never to read it.
 */
export const ApiTokenSection = ({
  project,
  canWrite,
}: ApiTokenSectionProps) => {
  const update = useUpdateProject(project.id);
  const [editing, setEditing] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [token, setToken] = useState("");
  const formId = useId();
  const editable = canWrite && !project.archivedAt;

  const close = () => {
    setEditing(false);
    setToken("");
    update.reset();
  };

  const save = (apiToken: string | null) =>
    update.mutate(
      { input: { apiToken } },
      {
        onSuccess: () => {
          toast.success(apiToken ? "API token saved" : "API token cleared");
          setClearing(false);
          close();
        },
        onError: (error) => {
          if (!apiToken) toast.error(error.message);
        },
      }
    );

  return (
    <BorderedSection
      title="API token"
      actions={
        editable && (
          <Row size="sm">
            <Button size="sm" onClick={() => setEditing(true)}>
              {project.hasApiToken ? "Replace token" : "Set token"}
            </Button>
            {project.hasApiToken && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => setClearing(true)}
              >
                Clear token
              </Button>
            )}
          </Row>
        )
      }
    >
      <Row size="sm" align="center">
        {project.hasApiToken ? (
          <Badge variant="success">Set</Badge>
        ) : (
          <Badge variant="light">Not set</Badge>
        )}
        <span className="ex-muted">
          Stored encrypted; it can be replaced or cleared, never read back.
        </span>
      </Row>

      <Modal
        show={editing}
        onClose={close}
        title={project.hasApiToken ? "Replace API token" : "Set API token"}
        footerButtons={[
          <Button key="cancel" variant="secondary" onClick={close}>
            Cancel
          </Button>,
          <Button
            key="save"
            type="submit"
            form={formId}
            isLoading={update.isPending}
          >
            Save token
          </Button>,
        ]}
      >
        <Form id={formId} onSubmit={() => save(token)}>
          <div className="ex-modal-body">
            <ErrorNotice error={update.error} fieldPaths={["apiToken"]} />
            <Input
              label="API token"
              type="password"
              autoComplete="off"
              required
              maxLength={1000}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              error={issueFor(update.error, "apiToken")}
            />
          </div>
        </Form>
      </Modal>

      <ConfirmationModal
        show={clearing}
        handleHide={() => setClearing(false)}
        handleConfirm={() => save(null)}
        title="Clear the API token?"
        body="The stored token is deleted. Set a new one to use it again."
        confirmButtonText="Clear token"
        isLoading={update.isPending}
      />
    </BorderedSection>
  );
};
