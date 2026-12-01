import { useCreateProject } from "@/features/projects/api/mutations";
import { Button, Form, Modal } from "@kosmeo-ui/react";
import { ErrorNotice } from "@/components/ErrorNotice";
import { useNavigate } from "react-router";
import { useState, useId } from "react";
import { toast } from "react-toastify";
import "./styles.css";
import {
  emptyToNull,
  PROJECT_FIELD_PATHS,
  ProjectFields,
  type ProjectFieldValues,
} from "./ProjectFields";

const EMPTY: ProjectFieldValues = {
  name: "",
  description: "",
  homepageUrl: "",
};

export const CreateProjectModal = ({ onClose }: { onClose: () => void }) => {
  const formId = useId();
  const navigate = useNavigate();
  const create = useCreateProject();
  const [values, setValues] = useState(EMPTY);
  // One key per dialog: a resubmit after a lost answer returns the same project.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const submit = () =>
    create.mutate(
      {
        idempotencyKey,
        input: {
          name: values.name.trim(),
          description: emptyToNull(values.description),
          homepageUrl: emptyToNull(values.homepageUrl),
        },
      },
      {
        onSuccess: (project) => {
          toast.success(`Created ${project.name}`);
          onClose();
          void navigate(`/projects/${project.id}`);
        },
      }
    );

  return (
    <Modal
      show
      onClose={onClose}
      title="New project"
      footerButtons={[
        <Button key="cancel" variant="secondary" onClick={onClose}>
          Cancel
        </Button>,
        <Button
          key="create"
          type="submit"
          form={formId}
          isLoading={create.isPending}
        >
          Create
        </Button>,
      ]}
    >
      <Form id={formId} onSubmit={submit}>
        <div className="ex-modal-body">
          <ErrorNotice error={create.error} fieldPaths={PROJECT_FIELD_PATHS} />
          <ProjectFields
            values={values}
            onChange={setValues}
            error={create.error}
          />
        </div>
      </Form>
    </Modal>
  );
};
