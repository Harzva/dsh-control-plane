# Changelog

## Unreleased

- Added Stage 7 local Release Candidate gates: locked CI, fresh DSH tarball
  packaging, public manifest/file-list verification, and disposable offline
  DSH Profile installation checks, pinned pnpm installation policy, and
  reproducible Bundle path normalization. The local candidate is ready; the
  overall Stage 7 public Tag/Release gate remains pending. No GitHub push, Tag,
  Release, or awesome submission has occurred.
- Increased the bounded Runtime Manager fixture wait to keep the concurrency
  regression stable under pnpm's full-suite process load without removing a
  finite timeout.
- Added Stage 6 public-safe hardening: Git history scanning, symlink and local
  config filename checks, read-only DSH Profile smoke validation, Runtime
  Adapter invocation secrecy, isolated recovery evidence, and DeepSeek Pro
  review. No Release or public submission has occurred.
- Added Stage 5 Scenario Adapter contracts and replaceable Generic Project,
  Developer Workspace, BrandOS, and Interview Learning metadata adapters.
- Added source commit/license provenance and a read-only DSH Scenario Catalog;
  the Interview Learning example contains topic summaries only, not question
  or answer content.
- Added the Stage 4 reference-only bridge for Plans, Artifacts, and Knowledge
  References, including bounded links, opaque refs, and metadata-only Provider
  operations.
- Added DSH Artifact Board and Knowledge Reference panels with matching strict
  Host/Remote contracts and isolated Profile verification.
- Added the Stage 3 installable DSH Bundle with a strict Host Typert manifest,
  bounded Remote projections, and Runtime Catalog, Session Board, and Plan
  Panel Web contributions.
- Added tarball-safe packaging without sibling `file:packages/*` dependencies,
  additive Settings Slot registration, local panel error boundaries, lifecycle
  disposers, and isolated DSH Web validation.
- Added the source-only Stage 2 Runtime Manager MVP with allowlisted DSH
  adapters, isolated homes, bounded stop recovery, and lifecycle tests.
- Added Stage 1 runtime-neutral contracts, public JSON Schemas, synthetic
  fixtures, JSON-safe serialization, and contract tests.
- Added the public project charter, architecture, security policy, contribution
  rules, and staged roadmap.
- Added synthetic Runtime configuration examples.
- Added a repeatable public safe-core scan and explicit npm package exclusions.
- GitHub publication, Release creation, and `awesome-dsh-plugin` submission
  have not occurred.
