# Build toolchain

Read before changing `package.json`, `pnpm-workspace.yaml`, `vite.config.ts`, `vitest.config.ts`, `tsconfig*.json`, `oxlint.config.ts`, `oxfmt.config.ts`, `eslint.config.mjs`, or dependency versions.

- Node.js and pnpm are both pinned through `devEngines` (`runtime` / `packageManager`, with
  `onFail: download`); pnpm provisions Node. No `.node-version`, no Corepack. Don't also set
  `packageManager` — pnpm 12 rejects having both
- The pnpm catalog (`pnpm-workspace.yaml`) pins `dompurify`, `echarts`, `typescript`, `vite` and
  `vue`, blanket-mapped through `overrides` so transitive deps resolve to the same version
- The `typescript` catalog entry is `npm:typescript-native-bridge@…` (tsgo), not stock TypeScript
- Local config imports use explicit `.ts` extensions and `import.meta.dirname` — no `__dirname`
- Local Vite plugins live in their own `vite.config.<name>.ts` files (`inject-version`, `yaml`,
  `jmuxer-stream`), each default-exporting a factory that returns a `Plugin`
- `vite-plugin-checker` runs vue-tsc, oxlint and ESLint (flat config) during dev only, not at build
- `vite-plugin-pwa` 2.0.0 passes Rolldown's deprecated `output.inlineDynamicImports` to the service
  worker build. The inline `fluidd:sw-code-splitting` plugin (`injectManifest.buildPlugins.vite`)
  maps it to `codeSplitting`; drop it once `vite-plugin-pwa` stops setting the option
- Lint is split: **oxlint** (`oxlint.config.ts`) lints all JS/TS and `.vue` scripts; **ESLint**
  (`eslint.config.mjs`) only runs `eslint-plugin-vue` on `.vue`, for the template rules oxlint
  cannot parse. `pnpm run lint` runs both. **oxfmt** (`oxfmt.config.ts`) owns all formatting
- The pre-commit hook is `pnpm exec lint-staged`; `lint-staged.config.ts` (auto-discovered,
  type-checked via `tsconfig.config.json`) has a single `'*'` entry whose commands run in order —
  SVGO, oxfmt, oxlint, ESLint — since SVGO and oxfmt both rewrite `.vue`. SVGO and oxfmt take
  every staged file and skip what they don't handle; `tools/svgo.mjs` keys `filesWithSvgs`
  by absolute path, so it accepts any path form. lint-staged hides
  unstaged hunks of partially staged files while tasks run — never go back to re-staging whole
  files
- oxlint enables the `correctness`, `suspicious` and `perf` categories as errors; the explicit
  `rules` are the rest of the old neostandard + typescript-eslint + regexp config, plus opt-outs.
  `eslint-plugin-regexp` runs inside oxlint as a `jsPlugins` entry. Both oxc configs are `.ts` and
  type-checked through `tsconfig.config.json`
- `lint` and `format` fix files in place; `lint:check` and `format:check` only report, and are what
  CI runs. Both lint scripts fail on warnings from either linter, as the pre-commit hook does. Don't
  pass flags to the lint scripts: they only reach ESLint, the last command
- Specs (`src/**/__tests__/**`) also get oxlint's `vitest` plugin (its `correctness` rules:
  focused/disabled tests, missing or conditional `expect`, un-awaited async assertions).
  `require-mock-type-parameters` is off — typing a `fetch` mock as `typeof fetch` would force
  casting every partial `Response`
- Circular imports are caught by oxlint's `import/no-cycle` (it replaced `skott`). It follows `@/`
  aliases and `.vue` imports — skott never followed `.vue` — but not type-only or dynamic
  `import()` ones. skott did report cycles closed by a dynamic `import()`; dropping those is
  deliberate, as a lazy import is how a cycle gets broken. `import/default` is off: it misreads
  Vite's `?worker` imports
- oxlint **skips `no-unused-vars` in `.vue` files** (the template may use them), so ESLint keeps
  `@typescript-eslint/no-unused-vars` for `.vue` — a disable comment for it there must be an
  `eslint-disable` one; everything oxlint reports uses `oxlint-disable`. For the same reason
  `no-unused-private-class-members` is off in `.vue` — since 1.98 it also checks TS `private`
  members, which templates use
- ESLint turns off every `eslint-plugin-vue` rule of type `layout` — those are formatting, and
  fight oxfmt
- `.vue` files format with `singleAttributePerLine` and `htmlWhitespaceSensitivity: 'strict'`.
  Strict never adds or removes template whitespace, so text-node rendering is unchanged — the
  cost is `>`-hugging output. SVG `<text>` content is still padded (`>H<` → `> H <`); SVG's
  default `xml:space` strips it
- oxfmt sorts imports (`sortImports`) only within the groups a blank line or comment marks off,
  so hand-made groups (`main.ts`) keep their order. Side-effect imports (`import 'x'`) never move
- `curly` is `multi-line`: when oxfmt wraps a long braceless `if` body onto its own line, oxlint
  then wants braces — `oxlint --fix` adds them
- `oxlint` and `oxfmt` are pinned to exact versions — oxfmt is pre-1.0 and its output still
  changes between releases (0.77 replaced the Prettier-based Vue formatter outright); bump them
  together with a reformat
- `src/locales/**` (Weblate), Markdown and `docs/**` are excluded from oxfmt
- `vitest.config.ts` owns environment, pool and setup files; `test:unit` is a bare `vitest`
- `unplugin-vue-components` is held at `^30` — v31 dropped Vue 2 (peer `vue: ^3`), so don't
  bump it until the Vue 3 migration
- `vue-tsc` is held at `~3.0.x` — 3.1.0 dropped Vue 2 support (`vueCompilerOptions.target: 2.7`),
  so don't bump past 3.0 until the Vue 3 migration
- `codeSplitting.groups` in `vite.config.ts` pins only `lodash-es`, `vue-vendor` (vue, router,
  vuex, i18n) and `vuetify`. Everything else (monaco, echarts, hls.js, …) deliberately stays on
  default lazy chunking — don't sweep it into a group
