# Vivo Open Source Standards

The standards every open-source repository in [vivo-us](https://github.com/vivo-us) follows: how
it is licensed, how its repository and code are laid out, which shared Vivo packages it builds on,
and how it is tested, released and secured. They are drawn from the products already published:
[tereo](https://github.com/vivo-us/tereo), [homileo](https://github.com/vivo-us/homileo),
[zeteo](https://github.com/vivo-us/zeteo), [kosmeo-ui](https://github.com/vivo-us/kosmeo-ui),
[dianemo](https://github.com/vivo-us/dianemo) and
[dianemo-plugins](https://github.com/vivo-us/dianemo-plugins).

## Standards

| #   | Section                                                                                                                                       | Applies to                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| 1   | [Licensing](standards/01-licensing.md): Apache-2.0, NOTICE, third-party licenses, contributions                                               | All                           |
| 2   | [Repository files and GitHub settings](standards/02-repository.md): required files, README outline, merging, CODEOWNERS                       | All                           |
| 3   | [Naming and packages](standards/03-naming-and-packages.md): product names, npm scopes, a service's packages                                   | All                           |
| 4   | [Tooling and code style](standards/04-tooling.md): Nx, TypeScript, Prettier, lint, Node versions ([full code style](standards/code-style.md)) | All                           |
| 5   | [Back-end services](standards/05-backend.md): entry files, routes, database, Tereo auth, outbox, deployment                                   | Services                      |
| 6   | [Front-end](standards/06-frontend.md): Bulletproof React, kosmeo-ui, Tereo sign-in                                                            | UIs                           |
| 7   | [Releases](standards/07-releases.md): version plans, release groups, npm trusted publishing                                                   | Published packages and images |
| 8   | [CI](standards/08-ci.md): the required jobs                                                                                                   | All                           |
| 9   | [Claude and agent tooling](standards/09-claude-tooling.md): CLAUDE.md, shared skills                                                          | All                           |
| 10  | [Security](standards/10-security.md): reporting, secrets, scanning                                                                            | All                           |

The shared Claude Code skills are in [`skills/`](skills/README.md).

## Using these standards

- **Starting a repository**: follow every section that applies, and copy the shared skills and
  workflows from here.
- **Changing a standard**: open a PR here. A standard changes here first; repositories follow.
- **A repository that falls short**: each existing repository has an issue listing its gaps.

## Current state

- Sections 1–10 written.
- Shared skills: `comments`, `pr-description`, `dev` and `test` (templates), `routes`, `backend`,
  `openapi`, `outbox`, `new-feature`, `ui`.
- Not yet: a repository template to start new projects from, and a check that compares a
  repository's skills with the copies here.
- Every existing repository has open gaps, tracked in an issue in that repository.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
