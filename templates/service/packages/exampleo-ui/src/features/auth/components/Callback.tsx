import { PageSpinner } from "@/components/PageSpinner";
import { useCompleteSignIn } from "@tereo-io/react";
import { describeSignInError } from "./SignedOut";
import { useNavigate } from "react-router";
import { useEffect } from "react";

/** /callback: exchanges Tereo's code, then replaces the address with the page asked for. */
export const Callback = () => {
  const { complete } = useCompleteSignIn();
  const navigate = useNavigate();

  useEffect(() => {
    complete(new URLSearchParams(window.location.search)).then(
      ({ returnTo }) => void navigate(returnTo ?? "/", { replace: true }),
      // The code and state must not stay in the address bar or the history.
      (err: unknown) =>
        void navigate("/signed-out", {
          replace: true,
          state: { error: describeSignInError(err) },
        })
    );
  }, [complete, navigate]);

  return <PageSpinner label="Signing you in…" />;
};
