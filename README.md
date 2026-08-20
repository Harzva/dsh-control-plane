# dsh-control-plane

Local-first developer control plane for composing, inspecting, and managing
multiple DeepSeek Harness runtimes, profiles, presets, sessions, plans, and
knowledge references.

## Status

The repository is currently in Stage 2: public foundation contracts and a
source-only local Runtime Manager MVP. DSH Bundle and Client UI integration
are not implemented yet.
Lifecycle terms such as start, stop, unload, reload, disable, and recovery are
future acceptance criteria in the roadmap at this stage, not shipped runtime
features.

## Why this exists

Developers often use more than one DSH environment: an official runtime, a
team-customized runtime, a development fork, and different Agent Presets for
different workflows. `dsh-control-plane` provides a stable local control plane
so those environments can be discovered, composed, inspected, and recovered
without mixing their private files or session data.

The project does not replace DSH. It provides a control-plane core and a
versioned DSH Bundle that can present the control plane inside DSH.

## Planned capabilities

- Register official, customized, development, and custom DSH runtimes.
- Inspect Profile and Preset references without copying private configuration.
- Start, stop, and health-check runtimes through allowlisted adapters.
- Connect Sessions to plans, artifacts, and knowledge references.
- Provide an additive DSH Host/Client integration panel.
- Add replaceable scenario adapters, including an interview-learning example.
- Validate releases in an isolated DSH Profile before public publication.

## Public safe-core

This repository contains public schemas, adapters, examples, tests, and
documentation. It does not contain credentials, raw chats, real sessions,
private knowledge, private machine paths, or production DSH configuration.

Machine-local values belong in the ignored `agentworkos.local.toml`. Public
examples use placeholders and synthetic identifiers.

## Architecture and roadmap

- [Vision](VISION.md)
- [Architecture](ARCHITECTURE.md)
- [Security policy](SECURITY.md)
- [Contribution guide](CONTRIBUTING.md)
- [Review protocol](docs/review-protocol.md)
- [Stage 1 foundation contract](docs/roadmap/stage-1-foundation-contract.md)
- [Stage 2 Runtime Manager](docs/roadmap/stage-2-runtime-manager.md)
- [Long-term roadmap](docs/dsh-control-plane-roadmap.md)

## DSH integration direction

The target plugin package will provide a `dsh.bundle` patch layer and, when
the selected DSH version supports it, a Web Client contribution through the
`dsh.client` contract. The exact peer versions and injected Client packages
will be locked after the target DSH release is selected and verified.

## Development status

The Stage 1 contracts and Stage 2 Runtime Manager are source-only. This
repository is not yet an installable DSH Bundle. Do not install this directory
into a production Profile. Bundle and Client integration begins in Stage 3.

## License

MIT. See [LICENSE](LICENSE).
