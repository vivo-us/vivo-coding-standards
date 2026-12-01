import { TereoAuthProvider, type TereoAuthConfig } from "@tereo-io/react";
import { ConfigError, loadConfig, type UiConfig } from "@/lib/config";
import { useEffect, useState, type ReactNode } from "react";
import { StartupError } from "@/components/StartupError";
import { PageSpinner } from "@/components/PageSpinner";
import { EXAMPLEO_API } from "@/lib/api";
import { loadMe } from "./me";

export const CALLBACK_PATH = "/callback";
export const SIGNED_OUT_PATH = "/signed-out";

const SignIn = ({ ui, children }: { ui: UiConfig; children: ReactNode }) => {
  // The provider reads its config once, at mount.
  const [config] = useState<TereoAuthConfig>(() => ({
    coreUrl: ui.tereoUrl,
    clientId: ui.clientId,
    redirectUri: `${window.location.origin}${CALLBACK_PATH}`,
    // The server serves this UI: its API is on the page's origin.
    apis: { [EXAMPLEO_API]: "" },
    loadUser: loadMe,
    // Tereo's socket says when the person's permissions change; the provider
    // then reloads GET /v1/me.
    live: true,
    signedOutPath: SIGNED_OUT_PATH,
  }));
  return <TereoAuthProvider config={config}>{children}</TereoAuthProvider>;
};

type Boot =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; ui: UiConfig };

/** Reads /ui-config.json, then mounts Tereo's sign-in with it. */
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [boot, setBoot] = useState<Boot>(() =>
    // PKCE needs WebCrypto, which browsers give only to secure contexts.
    window.isSecureContext === false
      ? {
          status: "error",
          message:
            "Sign-in needs https (or localhost): this page was opened over plain http.",
        }
      : { status: "loading" }
  );

  useEffect(() => {
    if (boot.status !== "loading") return;
    let current = true;
    loadConfig().then(
      (ui) => current && setBoot({ status: "ready", ui }),
      (err: unknown) =>
        current &&
        setBoot({
          status: "error",
          message:
            err instanceof ConfigError
              ? err.message
              : "The UI's configuration could not be read.",
        })
    );
    return () => {
      current = false;
    };
  }, [boot.status]);

  switch (boot.status) {
    case "loading":
      return <PageSpinner />;
    case "error":
      return (
        <StartupError
          title="Exampleo is not available"
          message={boot.message}
          onRetry={() => window.location.reload()}
        />
      );
    case "ready":
      return <SignIn ui={boot.ui}>{children}</SignIn>;
  }
};
