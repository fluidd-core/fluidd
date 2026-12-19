import child_process from 'node:child_process'
import packageJson from './package.json' with { type: 'json' }

import type { Plugin } from 'vite'

const getGitHash = (): string => {
  try {
    return child_process
      .execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    return 'unknown'
  }
}

const vitePluginInjectVersion = (): Plugin => {
  const version = `v${packageJson.version}`

  return {
    name: 'version',
    config: () => {
      return {
        define: {
          'import.meta.env.VERSION': JSON.stringify(packageJson.version),
          'import.meta.env.HASH': JSON.stringify(getGitHash())
        }
      }
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: '.version',
        source: version
      })

      this.emitFile({
        type: 'asset',
        fileName: 'release_info.json',
        source: JSON.stringify({
          project_name: 'fluidd',
          project_owner: 'fluidd-core',
          version
        })
      })
    }
  }
}

export default vitePluginInjectVersion
