import { isExpectedError, type ApiError } from "@/lib/api";
import { Alert } from "@kosmeo-ui/react";
import "./ErrorNotice.css";

interface ErrorNoticeProps {
  error: ApiError | null | undefined;
  /** Issue paths the form shows beside their fields; the rest are listed here. */
  fieldPaths?: string[];
}

/**
 * An API failure: the server's message and any issue no field shows. An
 * unexpected one carries the request id, which finds the server's logs.
 */
export const ErrorNotice = ({ error, fieldPaths = [] }: ErrorNoticeProps) => {
  if (!error) return null;
  const general = error.issues.filter((i) => !fieldPaths.includes(i.path));
  const expected = isExpectedError(error);
  return (
    <Alert
      variant="danger"
      heading={expected ? undefined : "Something went wrong"}
    >
      <p>{error.message}</p>
      {general.length > 0 && (
        <ul>
          {general.map((issue) => (
            <li key={`${issue.path}:${issue.message}`}>
              {issue.path ? `${issue.path}: ${issue.message}` : issue.message}
            </li>
          ))}
        </ul>
      )}
      {!expected && error.requestId && (
        <p className="ex-request-id">
          Request ID: <code>{error.requestId}</code>
        </p>
      )}
    </Alert>
  );
};
