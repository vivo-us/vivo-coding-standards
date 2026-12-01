import type { VersionedProject } from "@/features/projects/api/useProject";
import { useUpdateProject } from "@/features/projects/api/mutations";
import { Alert, Button, Form, Modal } from "@kosmeo-ui/react";
import { ErrorNotice } from "@/components/ErrorNotice";
import type { Project } from "@exampleo-io/sdk";
import { useState, useId } from "react";
import { toast } from "react-toastify";
import "./styles.css";
import {
  emptyToNull,
  PROJECT_FIELD_PATHS,
  ProjectFields,
  type ProjectFieldValues,
} from "./ProjectFields";

const valuesOf = (project: Project): ProjectFieldValues => ({
  name: project.name,
  description: project.description ?? "",
  homepageUrl: project.homepageUrl ?? "",
});

interface EditProjectModalProps {
  /** The version the edit starts from; its ETag goes out as `If-Match`. */
  current: VersionedProject;
  /** Fetches the project again, for an edit refused because it changed. */
  reload: () => Promise<VersionedProject | undefined>;
  onClose: () => void;
}

export const EditProjectModal = ({
  current,
  reload,
  onClose,
}: EditProjectModalProps) => {
  const formId = useId();
  const update = useUpdateProject(current.project.id);
  const [values, setValues] = useState(() => valuesOf(current.project));
  // Kept from when the dialog opened: a live update refreshing the project
  // underneath must not make a stale edit look current.
  const [base, setBase] = useState(current);
  const [reloading, setReloading] = useState(false);
  const stale = update.error?.status === 412;

  const submit = () =>
    update.mutate(
      {
        ifMatch: base.etag,
        input: {
          name: values.name.trim(),
          description: emptyToNull(values.description),
          homepageUrl: emptyToNull(values.homepageUrl),
        },
      },
      {
        onSuccess: (project) => {
          toast.success(`Saved ${project.name}`);
          onClose();
        },
      }
    );

  const startOver = async () => {
    setReloading(true);
    try {
      const latest = await reload();
      if (latest) {
        setBase(latest);
        setValues(valuesOf(latest.project));
        update.reset();
      }
    } finally {
      setReloading(false);
    }
  };

  return (
    <Modal
      show
      onClose={onClose}
      title="Edit project"
      footerButtons={[
        <Button key="cancel" variant="secondary" onClick={onClose}>
          Cancel
        </Button>,
        <Button
          key="save"
          type="submit"
          form={formId}
          disabled={stale}
          isLoading={update.isPending}
        >
          Save
        </Button>,
      ]}
    >
      <Form id={formId} onSubmit={submit}>
        <div className="ex-modal-body">
          {stale ? (
            <Alert variant="warning" heading="This project has changed">
              <p>
                Someone else changed it since you opened this form, so your edit
                was not saved. Reload to see their version, then make your
                change again.
              </p>
              <Button
                variant="warning"
                size="sm"
                isLoading={reloading}
                onClick={() => void startOver()}
              >
                Reload
              </Button>
            </Alert>
          ) : (
            <ErrorNotice
              error={update.error}
              fieldPaths={PROJECT_FIELD_PATHS}
            />
          )}
          <ProjectFields
            values={values}
            onChange={setValues}
            error={update.error}
          />
        </div>
      </Form>
    </Modal>
  );
};
