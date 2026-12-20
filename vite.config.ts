import path from 'node:path'
import vue from '@pedrolamas/plugin-vue2'
import { VuetifyResolver } from 'unplugin-vue-components/resolvers'
import Components from 'unplugin-vue-components/rolldown'
import { defineConfig } from 'vite'
import checker from 'vite-plugin-checker'
import { VitePWA } from 'vite-plugin-pwa'
import version from './vite.config.inject-version.ts'
import jmuxerStream from './vite.config.jmuxer-stream.ts'
import yaml from './vite.config.yaml.ts'

export default defineConfig({
  plugins: [
    VitePWA({
      srcDir: 'src',
      filename: 'sw.ts',
      strategies: 'injectManifest',
      // sends auth proxy cookies with the manifest request
      useCredentials: true,
      includeAssets: ['**/*.svg', '**/*.png', '**/*.ico'],
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ttf,woff,woff2,wasm}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 ** 2,
        buildPlugins: {
          vite: [
            {
              // vite-plugin-pwa 2.0.0 sets Rolldown's deprecated `inlineDynamicImports`
              name: 'fluidd:sw-code-splitting',
              outputOptions(options) {
                if (typeof options.inlineDynamicImports === 'boolean') {
                  const { inlineDynamicImports, ...rest } = options
                  return { ...rest, codeSplitting: !inlineDynamicImports }
                }
                return options
              }
            }
          ]
        }
      },
      manifest: {
        name: 'fluidd',
        short_name: 'fluidd',
        description: 'The Klipper web interface for managing your 3d printer',
        theme_color: '#2196F3',
        background_color: '#000000',
        icons: [
          {
            src: 'img/icons/android-chrome-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'img/icons/android-chrome-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'img/icons/android-chrome-maskable-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'img/icons/android-chrome-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ],
        shortcuts: [
          {
            name: 'Configuration',
            url: '#/configure',
            icons: [
              {
                src: 'img/icons/shortcut-configuration-96x96.png',
                sizes: '96x96',
                type: 'image/png'
              }
            ]
          },
          {
            name: 'Settings',
            url: '#/settings',
            icons: [
              {
                src: 'img/icons/shortcut-settings-96x96.png',
                sizes: '96x96',
                type: 'image/png'
              }
            ]
          }
        ]
      },
      devOptions: {
        enabled: true,
        type: 'module',
        navigateFallback: 'index.html'
      }
    }),
    vue(),
    version(),
    yaml(),
    jmuxerStream(),
    !process.env.VITEST &&
      checker({
        enableBuild: false,
        vueTsc: {
          tsconfigPath: path.resolve(import.meta.dirname, './tsconfig.app.json')
        },
        oxlint: true,
        eslint: {
          lintCommand: 'eslint .',
          useFlatConfig: true
        }
      }),
    Components({
      dts: !process.env.VITEST,
      dirs: ['src/components/common', 'src/components/layout', 'src/components/ui'],
      resolvers: [VuetifyResolver()]
    })
  ],

  css: {
    preprocessorOptions: {
      scss: {
        silenceDeprecations: ['import', 'global-builtin', 'slash-div', 'if-function'],
        quietDeps: true,
        additionalData: '@use "sass:color";\n@use "sass:map";\n@import "@/scss/variables";\n'
      },
      sass: {
        silenceDeprecations: ['import', 'global-builtin', 'slash-div', 'if-function'],
        quietDeps: true,
        additionalData: '@use "sass:color"\n@use "sass:map"\n@import "@/scss/variables.scss"\n'
      }
    }
  },

  envPrefix: 'VUE_',

  resolve: {
    // not `resolve.tsconfigPaths`: tsconfig.app.json `paths` holds type-only
    // redirects (vuex, monaco-editor) that would break runtime resolution
    alias: {
      '@': path.resolve(import.meta.dirname, './src')
    }
  },

  base: './',

  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // everything else (monaco, echarts, hls, iro, qr-scanner, …) stays
          // on rolldown's default lazy chunking — do NOT sweep into one chunk
          groups: [
            {
              name: 'lodash',
              test: /[\\/]node_modules[\\/]lodash-es[\\/]/
            },
            {
              name: 'vue-vendor',
              test: /[\\/]node_modules[\\/](?:vue|vue-router|vuex|vue-i18n)[\\/]/
            },
            {
              name: 'vuetify',
              test: /[\\/]node_modules[\\/]vuetify[\\/]/
            }
          ]
        }
      }
    }
  },

  server: {
    host: true,
    port: 8080
  }
})
