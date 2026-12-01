import { Alert, AuthPage, Button, FormActions } from "@kosmeo-ui/react";

interface StartupErrorProps {
  title: string;
  message: string;
  onRetry?: () => void;
  onSignOut?: () => void;
}

/** The app could not start: no configuration, or no account to show. */
export const StartupError = ({
  title,
  message,
  onRetry,
  onSignOut,
}: StartupErrorProps) => (
  <AuthPage title={title} subtitle="Exampleo">
    <Alert variant="danger">{message}</Alert>
    <FormActions align="fill">
      {onSignOut && (
        <Button variant="secondary" onClick={onSignOut}>
          Sign out
        </Button>
      )}
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </FormActions>
  </AuthPage>
);
