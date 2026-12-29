# UI

The UI (`packages/exampleo-ui`) is built into Exampleo's image and served by the server at `/`,
around the API under `/v1`. Routes are in `src/routes/ui/`, helpers in `src/utils/ui.ts`.

## What the server does for it

- **The build.** `UI_DIST_PATH` (default `packages/exampleo-ui/dist`, where the image puts it) is
  served as static files; Vite content-hashes everything under `/assets/`, which is cached for a
  year, and everything else is `no-cache`. Any other `GET` outside the reserved prefixes gets
  `index.html`, so client-side routes load on a refresh. Without a build the server logs it and
  serves the API alone.
- **Reserved prefixes.** `RESERVED_PREFIXES`: `/v1`, `/health`, `/ws`, `/assets` and
  `/ui-config.json`, matched case-insensitively. They never answer with the app shell (a missing
  asset is a JSON 404). The UI's `src/app/routes.test.tsx` reads this list and fails a route or a
  `public/` file under one.
- **`GET /ui-config.json`**, public: `{ "tereoUrl", "clientId" }`, the Tereo URL browsers use
  (`UI_TEREO_URL`, else `TEREO_URL`) and the UI's login client (`UI_CLIENT_ID`). Read at run time,
  so one image serves every deploy. Without `UI_CLIENT_ID` it answers 404 and the UI says sign-in
  is not configured.
- **Content security policy** on the UI's responses, replacing the API's stricter default:

  ```
  default-src 'self'; script-src 'self'; connect-src 'self' <Tereo's origin> <ws(s)://Tereo's host>;
  style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; object-src 'none';
  frame-ancestors 'none'; form-action 'self'; base-uri 'self'
  ```

  The page exchanges its sign-in code, renews its token and opens Tereo's socket (permission
  changes) at Tereo; `upgrade-insecure-requests` is added when Tereo is on https.

- **`GET /v1/me`**, any signed-in caller: who the token is and Exampleo's permissions they hold,
  the hierarchy applied. `@tereo-io/react` loads it as the user after sign-in and whenever Tereo
  reports a change to the person's permissions; each load asks Tereo
  about the token afresh.

## Sign-in

The UI signs in through Tereo with `@tereo-io/react`: the authorization code flow with PKCE as a
public client, tokens renewed through Tereo's refresh cookie. A deploy declares the login client
in a provisioning document of its own (the redirect URIs name the deploy's origin), as
`packages/exampleo-ui/tereo-dev-client.json` does for local development:

- `clientType: public`, `redirectUris: ["<origin>/callback"]`,
  `postLogoutRedirectUris: ["<origin>/signed-out"]`, `audience: ["exampleo"]`,
  `consentRequired: false`, `liveEvents: true`;
- Exampleo's origin in Tereo's `CORS_ALLOWED_ORIGINS`;
- Exampleo and Tereo on the same site, since Tereo's refresh cookie is `SameSite`.

A person sees the UI once they hold any `exampleo.projects.*` permission; the UI hides what they
may not do, and the API checks every call.

## Live updates

The UI opens one socket per tab to `/ws` ([realtime](realtime.md)), sending the access token in
the handshake and a fresh one on every reconnect. A `project.changed` message makes the lists,
the project and its activity refetch; a reconnect refetches everything on screen.
