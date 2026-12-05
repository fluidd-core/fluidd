import { relative } from 'node:path'
import { defineConfig } from 'lint-staged/config'

const filesWithSvgs = new Set(['src/globals.ts', 'src/plugins/afcIcons.ts'])

const command = (bin: string, files: string[]) =>
  files.length > 0 ? [`${bin} ${files.map(file => JSON.stringify(file)).join(' ')}`] : []

// A single entry, so its commands run in this order whatever `--concurrent` is: SVGO and oxfmt
// both rewrite `.vue` files, and the linters must see the fixed content. Paths are made
// relative, as `tools/svgo.mjs` looks up `filesWithSvgs` by repo-relative path.
export default defineConfig({
  '*': absoluteFiles => {
    const files = absoluteFiles.map(file =>
      relative(import.meta.dirname, file).replaceAll('\\', '/')
    )

    return [
      ...command(
        'node tools/svgo.mjs',
        files.filter(file => filesWithSvgs.has(file) || /\.(?:vue|svg)$/.test(file))
      ),
      ...command('oxfmt --no-error-on-unmatched-pattern', files),
      ...command(
        'oxlint --deny-warnings --no-error-on-unmatched-pattern',
        files.filter(file => /\.(?:js|mjs|cjs|ts|mts|cts|vue)$/.test(file))
      ),
      ...command(
        'eslint --max-warnings 0',
        files.filter(file => file.endsWith('.vue'))
      )
    ]
  }
})
