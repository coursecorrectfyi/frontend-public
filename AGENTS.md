# Agent guide: CourseCorrect website (`frontend-public`)

For AI coding agents working in this repo (Claude Code reads it through `CLAUDE.md`). Humans: start at
[README.md](README.md).

## What this is

The coursecorrect.fyi website:
- Next.js 15 (App Router), React 19, MUI 6 with light and dark themes;
- TanStack Query for server state;
- Firebase Authentication + NextAuth for sign-in;
- the Cora chat over SSE.

It talks to the CourseCorrect API (`backend-public`), whose contract is summarized in
[docs/backend-api.md](docs/backend-api.md).

## Read before changing things

| Area | Doc |
|---|---|
| Tests, known bugs, mutation check, troubleshooting | [docs/testing.md](docs/testing.md) |
| Backend contract as the frontend uses it | [docs/backend-api.md](docs/backend-api.md) |
| Analytics, consent, GTM | [docs/analytics.md](docs/analytics.md) |
| Deploy, crawler access | [docs/deployment-gcp.md](docs/deployment-gcp.md) |
| Structured data | [docs/schema-markup.md](docs/schema-markup.md) |
| Open work | [docs/backlog.md](docs/backlog.md) |

## Commands

```sh
npm run verify -- --no-ci   # the acceptance gate: typecheck, all tests with coverage, known-bug check, build
npm test                    # tests only; no backend, Firebase, network or .env needed
npm run typecheck           # `next build` skips type errors (ignoreBuildErrors), so always run this
npm run test:mutations      # optional, slow: deliberate breaks the tests must catch
```

- Run `npm run verify` through bash, as the README says. CI runs `npm run verify -- --no-ci` and a gitleaks scan on
  every PR and push to `main`.
- `npm run lint` currently fails with known errors (deferred): don't add new ones.

## How the tests work

- Vitest + React Testing Library + user-event + MSW. Everything external is mocked at its boundary, and the harness
  fails any test that tries to reach the network ([docs/testing.md](docs/testing.md)).
- **Known bugs** are `it.fails(...)` tests with a `KNOWN BUG` comment; `npm run test:known-bugs` checks each fails on
  its assertion. When you fix one, change it to `it(...)` and update `docs/testing.md`.
- When you add a behaviour, consider adding a matching break to `scripts/mutations.mjs`, so the mutation check proves
  a test guards it.

## UI rules

- Use MUI components (`Box`, `Typography`, `Stack`, `Grid2`, `Paper`, …), not custom HTML/CSS.
- Colours come from `theme.palette.*` or `sx` theme callbacks, never hard-coded hex values.
- Support both modes: `(theme) => theme.palette.mode === 'dark' ? darkValue : lightValue`. The theme has a
  `primaryDark` palette extension and an `applyDarkStyles` helper.
- Use `alpha()` from `@mui/material/styles` for translucent overlays.
- Follow the patterns of the components around the one you're changing.

## Rules for agents

- **This repo is public.** Contact emails, the operator name and similar values are **placeholders** here
  (`src/config/content/`). Real values are copied in from a private ops repo at deploy, which then checks that no
  placeholder is live. Never commit real values, secrets or business data.
- Update the docs in the same change when behaviour changes.
- Don't run deploys or cloud CLIs. Hand those to the maintainer.
