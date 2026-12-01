import { rememberReturnPath, type SignedInUser } from "@/lib/auth";
import { hasSession, readTokens, useAuth } from "@tereo-io/react";
import { StartupError } from "@/components/StartupError";
import { PageSpinner } from "@/components/PageSpinner";
import { useEffect, type ReactNode } from "react";
import { NoAccess } from "@/features/auth";

/**
 * Pages render only for someone signed in with an Exampleo permission. A
 * visitor with no session is sent to /signed-out by the provider; this keeps
 * the page they asked for, for the sign-in that starts there.
 */
export const AuthGate = ({ children }: { children: ReactNode }) => {
  const { user, isLoading, signOut, reloadUser } = useAuth<SignedInUser>();
  const noSession = !user && !isLoading && !readTokens() && !hasSession();

  useEffect(() => {
    if (noSession) rememberReturnPath();
  }, [noSession]);

  if (user) return user.permissions.length === 0 ? <NoAccess /> : children;
  if (isLoading || noSession) return <PageSpinner />;
  if (!readTokens()) {
    return (
      <StartupError
        title="Your session could not be restored"
        message="Tereo did not renew your session. Try again, or sign out to start over."
        onRetry={() => window.location.reload()}
        onSignOut={() => void signOut()}
      />
    );
  }
  return (
    <StartupError
      title="Your account could not be loaded"
      message="Exampleo did not answer GET /v1/me. A token issued without an organization can't use Exampleo."
      onRetry={() => void reloadUser()}
      onSignOut={() => void signOut()}
    />
  );
};
