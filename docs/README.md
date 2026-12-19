# Draftpace documentation

Organised with [Diátaxis](https://diataxis.fr/): pick the kind of help you need.

|                 | Learning                                                                                                                                     | Working                                                                                                                                                            |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Practical**   | **Tutorial** — [Pace your first project](TUTORIAL.md): from a new account to a finished draft.                                               | **How-to guides** — [HOW-TO.md](HOW-TO.md): reset the demo, change the schema, add an endpoint, deploy behind HTTPS, back up.                                      |
| **Theoretical** | **Explanation** — [Architecture](ARCHITECTURE.md) (C4, flows, pace rules, lifecycle, limitations) and the [decision records](adr/README.md). | **Reference** — [REST API](API.md) + [openapi.yaml](openapi.yaml), [Database](DATABASE.md), configuration and scripts in the [README](../README.md#configuration). |

## Diagrams

Mermaid sources live in [`diagrams/`](diagrams/) next to rendered SVGs; the Markdown files embed
the same sources so GitHub renders them inline.

| Diagram                  | Source                                                        | Rendered                                                      | Used in                                                        |
| ------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------- |
| Entity–relationship      | [erd.mmd](diagrams/erd.mmd)                                   | [erd.svg](diagrams/erd.svg)                                   | [DATABASE.md](DATABASE.md)                                     |
| Data flow, level 0       | [dfd-level0.mmd](diagrams/dfd-level0.mmd)                     | [dfd-level0.svg](diagrams/dfd-level0.svg)                     | [ARCHITECTURE.md](ARCHITECTURE.md#data-flow)                   |
| Data flow, level 1       | [dfd-level1.mmd](diagrams/dfd-level1.mmd)                     | [dfd-level1.svg](diagrams/dfd-level1.svg)                     | [ARCHITECTURE.md](ARCHITECTURE.md#data-flow)                   |
| C4 context               | [c4-context.mmd](diagrams/c4-context.mmd)                     | [c4-context.svg](diagrams/c4-context.svg)                     | [ARCHITECTURE.md](ARCHITECTURE.md)                             |
| C4 container             | [c4-container.mmd](diagrams/c4-container.mmd)                 | [c4-container.svg](diagrams/c4-container.svg)                 | [ARCHITECTURE.md](ARCHITECTURE.md), [README](../README.md)     |
| C4 component (API)       | [c4-component.mmd](diagrams/c4-component.mmd)                 | [c4-component.svg](diagrams/c4-component.svg)                 | [ARCHITECTURE.md](ARCHITECTURE.md)                             |
| Sequence: sign-in        | [sequence-auth.mmd](diagrams/sequence-auth.mmd)               | [sequence-auth.svg](diagrams/sequence-auth.svg)               | [ARCHITECTURE.md](ARCHITECTURE.md#signing-in)                  |
| Sequence: logging words  | [sequence-log-session.mmd](diagrams/sequence-log-session.mmd) | [sequence-log-session.svg](diagrams/sequence-log-session.svg) | [ARCHITECTURE.md](ARCHITECTURE.md#logging-words-the-core-flow) |
| Sequence: dashboard      | [sequence-dashboard.mmd](diagrams/sequence-dashboard.mmd)     | [sequence-dashboard.svg](diagrams/sequence-dashboard.svg)     | [ARCHITECTURE.md](ARCHITECTURE.md#building-the-dashboard)      |
| State: project lifecycle | [state-project.mmd](diagrams/state-project.mmd)               | [state-project.svg](diagrams/state-project.svg)               | [ARCHITECTURE.md](ARCHITECTURE.md#project-lifecycle)           |
| Deployment               | [deployment.mmd](diagrams/deployment.mmd)                     | [deployment.svg](diagrams/deployment.svg)                     | [ARCHITECTURE.md](ARCHITECTURE.md#deployment)                  |

Re-render after editing a source (Mermaid CLI installed globally, not as a project dependency):

```bash
npm i -g @mermaid-js/mermaid-cli
for f in docs/diagrams/*.mmd; do mmdc -i "$f" -o "${f%.mmd}.svg" -b white -t neutral; done
```

## Also in this repository

[Contributing](../CONTRIBUTING.md) · [Code of conduct](../CODE_OF_CONDUCT.md) ·
[Security policy](../SECURITY.md) · [Changelog](../CHANGELOG.md) · [Publishing to GitHub](../PUSHING.md)
