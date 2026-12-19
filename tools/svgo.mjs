import { readFile, writeFile, glob, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { optimize as svgoOptimize } from 'svgo'
import svgoConfig from '../svgo.config.mjs'

const repoRoot = resolve(import.meta.dirname, '..')

// Each regexp captures the text before an SVG path, then the path itself
const vueFileSvgs = [/(<path[^>]* d=")([^"]*)(?=")/g]

// Keyed by absolute path, so the lookup works whatever form the path was given in
const filesWithSvgs = {
  [resolve(repoRoot, 'src/globals.ts')]: [/(const mdi\S+ = ')([^']*)(?=')/g],
  [resolve(repoRoot, 'src/plugins/afcIcons.ts')]: [/(const afc\S+ =\s+')([^']*)(?=')/g]
}

const writeFileIfContentChanged = async (path, before, after) => {
  if (before === after) {
    return
  }

  console.log(`Optimized SVG paths in ${path}
  Before:  ${before.length} bytes
  After:   ${after.length} bytes
  Saved:   ${before.length - after.length} bytes, ${((after.length / before.length) * 100).toFixed(2)}%`)

  await writeFile(path, after, { encoding: 'utf8' })
}

const optimizeSvgPath = inputSvgPath => {
  const { data } = svgoOptimize(`<path d="${inputSvgPath}"/>`, svgoConfig)

  const startIndex = data.indexOf('d="') + 3
  const endIndex = data.lastIndexOf('"')

  const outputSvgPath = data.slice(startIndex, endIndex)

  return outputSvgPath
}

const optimizeSvgFile = async file => {
  const contentBefore = await readFile(file, { encoding: 'utf8' })

  const { data: contentAfter } = svgoOptimize(contentBefore, svgoConfig)

  await writeFileIfContentChanged(file, contentBefore, contentAfter)
}

const optimizeFileWithSvgs = async (file, regexps) => {
  const contentBefore = await readFile(file, { encoding: 'utf8' })

  let contentAfter = contentBefore

  for (const regexp of regexps) {
    contentAfter = contentAfter.replaceAll(regexp, (match, head, inputSvgPath) => {
      const outputSvgPath = optimizeSvgPath(inputSvgPath)

      return `${head}${outputSvgPath}`
    })
  }

  await writeFileIfContentChanged(file, contentBefore, contentAfter)
}

const fileExists = async path => {
  try {
    const stats = await stat(path)

    return stats.isFile()
  } catch {
    return false
  }
}

// Existing files are taken literally, so names with glob characters (`[id].svg`) still work
async function* expandPatterns(patterns) {
  for (const pattern of patterns) {
    if (await fileExists(pattern)) {
      yield pattern
    } else {
      yield* glob(pattern)
    }
  }
}

;(async () => {
  const { positionals: patterns } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true
  })

  for await (const filename of expandPatterns(patterns)) {
    if (filename.endsWith('.svg')) {
      await optimizeSvgFile(filename)
    } else if (filename.endsWith('.vue')) {
      await optimizeFileWithSvgs(filename, vueFileSvgs)
    } else {
      const regexps = filesWithSvgs[resolve(filename)]

      if (regexps) {
        await optimizeFileWithSvgs(filename, regexps)
      }
    }
  }
})()
