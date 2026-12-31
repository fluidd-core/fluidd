# Contributing to Fluidd

Fluidd is an independent web client for [Klipper](https://github.com/Klipper3d/klipper)
(via [Moonraker](https://github.com/Arksine/moonraker)), built with Vue 2.7 and TypeScript.

Contributions of all kinds are welcome — bug reports, feature requests, code, and
translations. This document covers the process and rules. For setup instructions and a
tour of the codebase, see the
[Development guide](https://docs.fluidd.xyz/development/).

## Before you start

- Read the [Development guide](https://docs.fluidd.xyz/development/) — it covers the
  Dev Container, running Fluidd locally, and a quick architecture overview.
- After cloning, run `pnpm i --frozen-lockfile` to install dependencies. This also sets up
  the Git hooks that pre-validate your commits. If you don't have pnpm yet, run `npx get-pnpm`
  from outside the clone first (`npm` refuses to run inside a project that pins pnpm) — see the
  [Development guide](https://docs.fluidd.xyz/development/) for details.

## Branching and pull requests

- Create your work on a feature branch from `develop` — for example,
  `feat/my-feature` branched from `develop`. Do not open pull requests from
  `develop` or `master` directly.
- **Pull request titles must follow [conventional commits](https://www.conventionalcommits.org/en/v1.0.0/)**.
  This is enforced by CI.
- Accepted pull requests are squashed and rebased onto `develop` when merged.

## Commits

- Use [conventional commits](https://www.conventionalcommits.org/en/v1.0.0/) for every
  commit message. Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`,
  `test`, `build`, `ci`, `chore`, `revert`, `types`, `i18n`.
- The first line of the commit message must be **50 characters or fewer**, excluding the
  type and scope — enforced by the `commit-msg` Git hook. Merge, `fixup!`, `squash!` and
  `amend!` commits are exempt from the type and length checks.
- Every commit must include a `Signed-off-by` line. The easiest way is to commit with
  `git commit -s`. Signing off acknowledges the
  [Developer Certificate of Origin](./developer-certificate-of-origin) and must
  contain your real name and a current email address. Example:

  ```text
  feat: my feature

  Some description of what changed and why.

  Signed-off-by: Your Name <your@email>
  ```

## AI-assisted contributions

AI tools are welcome, and we ask you to be open about using them: it tells reviewers how a
change was made and keeps the project history honest.

- If an AI tool helped write a commit, add an `Assisted-by` line naming the agent and the model,
  in the [format used by the Linux kernel](https://docs.kernel.org/process/coding-assistants.html),
  `Assisted-by: AGENT_NAME:MODEL_VERSION`. Example:

  ```text
  feat: my feature

  Some description of what changed and why.

  Assisted-by: Claude:claude-opus-5-6
  Signed-off-by: Your Name <your@email>
  ```

- Disclose every model that helped with the commit, with one `Assisted-by` line for each:

  ```text
  Assisted-by: Claude:claude-opus-5-6
  Assisted-by: Claude:claude-sonnet-5-6
  ```

- Keep every `Assisted-by` line when amending or squashing. Git drops the message of `fixup!`
  commits, so copy their lines into the final commit.
- AI assistants must not add themselves as `Co-authored-by`. That line is for people: an AI tool
  can't be an author or take responsibility for a change. Many tools add it by default, so check
  your commits and replace it with `Assisted-by`.
- The `Signed-off-by` line must always be your own, never the AI tool's. By signing off, you
  confirm that you have reviewed and understood the change, and that you take responsibility for it.

## Code quality

Source must pass linting and type-checking with **zero warnings and zero type errors**.
Before pushing, run:

```bash
pnpm run format
pnpm run lint
pnpm run type-check
pnpm run test
```

CI runs the same checks (plus a production build) on
every pull request. They don't stop at the first failure, so a single run reports
lint (including circular imports), format, type and test problems together.

CI also comments on each pull request with the gzip bundle-size difference against the
merge-base, so changes that pull a large dependency into an eagerly loaded chunk are
visible in review.

## Translations

Translations are managed via [Weblate](https://hosted.weblate.org/engage/fluidd/) — do
not edit non-English files in `src/locales/` directly. New strings should be added to
`src/locales/en.yaml`; Weblate handles the rest. See the
[Localization section](https://docs.fluidd.xyz/development/#localization) of the
Development guide for more.

## A note on `AGENTS.md`

The `AGENTS.md` file in the repository root is a reference written for AI coding assistants
(Claude Code, Cursor, and similar tools). Together with the topic guides in `.agents/`, it
documents architecture, patterns, and gotchas in detail. `CLAUDE.md` is a link to it.
Humans are welcome to read it as a deeper second source, but the canonical onboarding doc for
human contributors is the [Development guide](https://docs.fluidd.xyz/development/).
