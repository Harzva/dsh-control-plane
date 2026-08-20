# dsh-control-plane repository rules

## Purpose

This repository is the public safe-core of `dsh-control-plane`, a local-first
developer control plane for multiple DeepSeek Harness runtimes.

The repository is written for DSH developers. It must remain useful without
Harvis private workspaces, private knowledge bases, real machine paths, or
credentials.

## Required first reads

Before any implementation, read:

1. `docs/dsh-control-plane-roadmap.md`.
2. The current DSH and Cordis package contracts for the target version.
3. The stage-specific documents linked from the roadmap.

Do not enter a later roadmap stage until the current stage's exit criteria are
verified.

## Public safe-core boundary

Never commit:

- tokens, cookies, API keys, `.env` values, or credential dumps;
- raw chats, real Sessions, private knowledge, private SOPs, or diagnostics;
- real user directories, absolute machine paths, ports, or `DSH_HOME` values;
- private repository names, screenshots with sensitive content, or local logs.

Use `agentworkos.local.toml` for machine-specific configuration. It is ignored
and must never be included in examples, fixtures, package files, releases, or
review packs. Public examples use placeholders such as `${LOCAL_DSH_HOME}`.

## Runtime and plugin rules

- Runtime lifecycle operations go through an explicit allowlisted Adapter.
- UI code must not construct or execute arbitrary shell commands.
- Host/Client communication is JSON-safe and contains only minimal scalar data.
- Optional features use local failure boundaries and owned disposers.
- A plugin must not replace the DSH root tree when an additive Slot is enough.
- Stop, unload, reload, and disable behavior are required acceptance paths.
- Never edit a shipped preset, installed application package, or production
  Profile as the first test environment.

## Verification and handoff

Report the exact checks that ran, the DSH version used, the isolation method,
the privacy scan result, the DeepSeek Pro review result, and whether anything
was committed, pushed, released, or submitted for review.

