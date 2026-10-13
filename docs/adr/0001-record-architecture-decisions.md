# 0001. Record architecture decisions

Date: 2026-10-13

## Status

Accepted

## Context

Pet Portal is built by an AI coding agent and three human contributors with mixed backend
experience. Decisions that are not written down get re-litigated, and the architecture
document (`PET_PORTAL_ARCHITECTURE.md`) is too large to carry the reasoning behind every
choice.

## Decision

We record significant architecture decisions as Architecture Decision Records in
`docs/adr/`, numbered sequentially, in the format popularised by Michael Nygard: Context,
Decision, Consequences. An ADR may override the architecture document; the document says so
in its first paragraph.

## Consequences

- Every decision that changes layering, a dependency choice, or a cross-cutting rule gets an
  ADR before or with the commit that lands it.
- ADRs are never edited after acceptance; a change gets a new ADR that supersedes the old one.
