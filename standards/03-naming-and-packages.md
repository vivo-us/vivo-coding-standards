# 3. Naming and packages

## 3.1 Product names (recommended)

VIVO's open-source products are named with Greek-derived words ending in **-eo** (for example,
tereo). New products are encouraged, not required, to follow this.
When a product follows it, its README's first paragraph gives the word's meaning.

Names are lowercase in package names and repository names, and capitalized in prose ("Tereo").

## 3.2 npm scopes _(open source only; see [11](11-closed-source.md))_

- Each product publishes under **its own npm scope**, not a shared VIVO scope.
- New products use **`@<name>-io`** (`@tereo-io/sdk`, `@zeteo-io/sdk`).
- Existing scopes that don't follow the pattern (`@kosmeo-ui`, `@dianemo`) are not renamed.
- The repository always lives in `vivo-us`, whatever the scope.

## 3.3 Packages in a service repository

A service repository is an npm-workspaces monorepo under `packages/`:

| Package                                                  | Published                                                       | Required                    |
| -------------------------------------------------------- | --------------------------------------------------------------- | --------------------------- |
| `<name>`: the server                                     | No (`"private": true`); ships as the container image            | Yes                         |
| `@<name>-io/sdk`: the client app services use to call it | npm                                                             | Yes                         |
| `<name>-ui`: the admin or user UI                        | No; built into the server's image ([Section 6](06-frontend.md)) | When the service has a UI   |
| `@<name>-io/react`: React bindings for apps              | npm                                                             | When apps need them         |
| `@<name>-io/mcp`: MCP tooling                            | npm                                                             | When the service offers MCP |
| `<name>-e2e`: end-to-end tests                           | No                                                              | Optional                    |

Library repositories publish each package under the product's scope, and may
keep example or demo apps under `apps/`, which are private.
