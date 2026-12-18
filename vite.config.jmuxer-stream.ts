import path from 'node:path'

import type { Plugin } from 'vite'

const jmuxerImporter = /[\\/]node_modules[\\/]jmuxer[\\/]/

// jmuxer requires Node's `stream` only for `createStream()`, which is never called.
// Build only: dev pre-bundling externalizes it without a warning, and Vitest needs the
// real module
const vitePluginJmuxerStream = (): Plugin => {
  const emptyStream = path.resolve(import.meta.dirname, './src/util/empty-stream.ts')

  return {
    name: 'jmuxer-stream',
    apply: 'build',
    enforce: 'pre',
    resolveId(id, importer) {
      if (id === 'stream' && importer && jmuxerImporter.test(importer)) {
        return emptyStream
      }
    }
  }
}

export default vitePluginJmuxerStream
