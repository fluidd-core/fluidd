import { defineConfig } from 'lint-staged/config'

// lint-staged splits commands with `string-argv`, which has no escapes: quotes are taken as-is
const quote = (file: string) => (file.includes('"') ? `'${file}'` : `"${file}"`)

const command = (bin: string, files: string[]) =>
  files.length > 0 ? [`${bin} ${files.map(quote).join(' ')}`] : []

// A single entry, so its commands run in this order whatever `--concurrent` is: SVGO and oxfmt
// both rewrite `.vue` files, and the linters must see the fixed content. Both skip files they
// don't handle, so they take every staged file.
export default defineConfig({
  '*': [
    'node tools/svgo.mjs',
    'oxfmt --no-error-on-unmatched-pattern',
    files =>
      command(
        'oxlint --deny-warnings --no-error-on-unmatched-pattern',
        files.filter(file => /\.(?:js|mjs|cjs|ts|mts|cts|vue)$/.test(file))
      ),
    files =>
      command(
        'eslint --max-warnings 0',
        files.filter(file => file.endsWith('.vue'))
      )
  ]
})
