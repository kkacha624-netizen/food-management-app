# Project instructions

## Goal
Build a food management application.

## Development rules
- Use Python 3.14.
- Add tests for new features.
- Do not change unrelated files.
- Keep functions small and simple.

## Validation
Run:

pytest
## Formal acceptance tests
- Before changing domain behavior, define executable Lean cases and prove with ↔
  that passing expresses the intended property. Generate reference vectors from
  those definitions and compare the application against them in CI.
- Document what remains outside the model (e.g. device and network checks).
  Never infer universal implementation correctness from finite examples.
