import { defineConfig } from 'lint-staged/config'

// Runs with `--concurrent false` (see `.husky/pre-commit`), so entries run in this order: SVGO
// and oxfmt both rewrite `.vue` files, and the linters must see the fixed content.
export default defineConfig({
  '{src/globals.ts,src/plugins/afcIcons.ts,**/*.vue,**/*.svg}': 'node tools/svgo.mjs',
  '*': 'oxfmt --no-error-on-unmatched-pattern',
  '*.{js,mjs,cjs,ts,mts,cts,vue}': 'oxlint --deny-warnings --no-error-on-unmatched-pattern',
  '*.vue': 'eslint --max-warnings 0'
})
