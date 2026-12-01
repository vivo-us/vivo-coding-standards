# Errors

Every error the API answers is JSON in one shape:

```json
{
  "error": "invalid_request",
  "error_description": "Invalid request body. name: Too small",
  "issues": [{ "path": "name", "message": "Too small" }],
  "request_id": "6f1c…"
}
```

- `error` is a snake_case code from the table below; clients branch on it, never on the text.
- `error_description` is for people and may change.
- `issues` comes with validation failures: each `{ path, message }`, `path` dotted (`"name"`, `""`
  for the whole value).
- `request_id` is the request's `X-Request-Id` (the caller's, when it sent a well-formed one, or
  one the server made up). The same id is on the response header and on every log line of the
  request, so a report quoting it finds the logs.

Handlers throw the classes in `src/utils/errors.ts`; `errorHandler` writes the body. A database
error no handler mapped goes through `src/utils/prismaErrors.ts`; anything unrecognised is a 500
`server_error` that reveals nothing.

## Codes

`src/tests/conventions/errorCodes.unit.test.ts` reads every code from the source and fails when one
is missing here.

| Status | Codes                                                                                                                        |
| ------ | ---------------------------------------------------------------------------------------------------------------------------- |
| 400    | `invalid_request`, `invalid_cursor`                                                                                          |
| 401    | `unauthorized`                                                                                                               |
| 403    | `forbidden`, `organization_required`                                                                                         |
| 404    | `not_found`                                                                                                                  |
| 409    | `conflict`, `resource_archived`, `already_archived`, `not_archived`, `idempotency_key_reused`, `idempotency_key_in_progress` |
| 412    | `precondition_failed`                                                                                                        |
| 413    | `payload_too_large`                                                                                                          |
| 414    | `uri_too_long`                                                                                                               |
| 429    | `too_many_requests`                                                                                                          |
| 500    | `server_error`                                                                                                               |
| 503    | `query_timeout`, `temporarily_unavailable`                                                                                   |

## Notes

- **404 hides what the caller may not see**: a project in another organization is `not_found`, as
  if it did not exist.
- **429** carries `Retry-After` (seconds) and `retry_after` in the body. Limits are counted in
  Redis, so every pod spends one budget: `RATE_LIMIT_PRE_AUTH_PER_SECOND` per IP on `/v1`, then
  `RATE_LIMIT_PER_SECOND` per caller.
- **412** answers an `If-Match` that names no current version: re-read the project (its `ETag`)
  and retry.
- **409 `idempotency_key_*`**: a key reused with a different request, or a retry that arrived while
  the first request still runs.
- **503 `query_timeout`** is a statement that ran past `DB_STATEMENT_TIMEOUT_MS`; it carries
  `Retry-After`.
- **503 `temporarily_unavailable`** means Postgres or Redis didn't answer (unreachable, or a Redis
  command past its 1 s timeout); it carries `Retry-After`. Readiness stays up through such an
  outage, so every pod answers this rather than leaving the load balancer nothing to route to.
