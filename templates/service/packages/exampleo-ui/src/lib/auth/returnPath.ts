// The provider sends a visitor with no session to /signed-out without saying
// where they were going; this keeps it for the sign-in that starts there.
const KEY = "exampleo-ui:return-path";

// One leading slash: "//host" and "/\host" are read by browsers as another site.
const SAME_ORIGIN_PATH = /^\/(?![/\\])/;

export const rememberReturnPath = (): void => {
  const { pathname, search, hash } = window.location;
  const path = `${pathname}${search}${hash}`;
  if (!SAME_ORIGIN_PATH.test(path)) return;
  try {
    sessionStorage.setItem(KEY, path);
  } catch {
    // Storage unavailable: sign-in lands on "/".
  }
};

/** The remembered path, removed so a later sign-in doesn't reuse it. */
export const takeReturnPath = (): string | undefined => {
  try {
    const path = sessionStorage.getItem(KEY) ?? undefined;
    sessionStorage.removeItem(KEY);
    return path !== undefined && SAME_ORIGIN_PATH.test(path) ? path : undefined;
  } catch {
    return undefined;
  }
};
