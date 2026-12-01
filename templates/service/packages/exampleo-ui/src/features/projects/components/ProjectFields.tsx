import { issueFor, type ApiError } from "@/lib/api";
import { Input, TextArea } from "@kosmeo-ui/react";

export interface ProjectFieldValues {
  name: string;
  description: string;
  homepageUrl: string;
}

/** The fields a field-level issue from the server is shown beside. */
export const PROJECT_FIELD_PATHS = ["name", "description", "homepageUrl"];

export const emptyToNull = (value: string): string | null =>
  value.trim() === "" ? null : value.trim();

interface ProjectFieldsProps {
  values: ProjectFieldValues;
  onChange: (values: ProjectFieldValues) => void;
  error: ApiError | null;
}

export const ProjectFields = ({
  values,
  onChange,
  error,
}: ProjectFieldsProps) => {
  const set =
    (field: keyof ProjectFieldValues) => (e: { target: { value: string } }) =>
      onChange({ ...values, [field]: e.target.value });
  return (
    <>
      <Input
        label="Name"
        name="name"
        required
        maxLength={255}
        autoFocus
        value={values.name}
        onChange={set("name")}
        error={issueFor(error, "name")}
      />
      <TextArea
        label="Description"
        value={values.description}
        onChange={set("description")}
        rows={3}
      />
      {issueFor(error, "description") && (
        <p className="ex-field-error">{issueFor(error, "description")}</p>
      )}
      <Input
        label="Homepage"
        name="homepageUrl"
        type="url"
        placeholder="https://example.com"
        value={values.homepageUrl}
        onChange={set("homepageUrl")}
        error={issueFor(error, "homepageUrl")}
        helperText="Checked from the server every so often."
      />
    </>
  );
};
