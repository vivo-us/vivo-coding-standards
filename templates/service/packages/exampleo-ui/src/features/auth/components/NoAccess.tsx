import { AuthPage, Button } from "@kosmeo-ui/react";
import { useAuth } from "@tereo-io/react";

/** Signed in, but holding none of Exampleo's permissions. */
export const NoAccess = () => {
  const { signOut } = useAuth();
  return (
    <AuthPage title="No access" subtitle="Exampleo">
      <p>
        Your account has no access to Exampleo. Ask an administrator for a role
        with <code>exampleo.projects.read</code>.
      </p>
      <Button variant="secondary" fullWidth onClick={() => void signOut()}>
        Sign out
      </Button>
    </AuthPage>
  );
};
