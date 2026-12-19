import { parse } from 'yaml'

import type { Plugin } from 'vite'

const vitePluginYaml = (): Plugin => {
  return {
    name: 'yaml',
    transform: {
      filter: {
        id: /\.ya?ml$/
      },
      handler: code => {
        return {
          code: `export default ${JSON.stringify(parse(code))}`,
          map: null
        }
      }
    }
  }
}

export default vitePluginYaml
