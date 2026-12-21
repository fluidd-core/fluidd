import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const SCRIPT = resolve(import.meta.dirname, '../../tools/bundle-size.mjs')

function runTool(args: string[]): string {
  return execFileSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  })
}

describe('tools/bundle-size.mjs', () => {
  let workDir: string

  beforeEach(() => {
    workDir = mkdtempSync(join(tmpdir(), 'fluidd-bundle-size-'))
  })

  afterEach(() => {
    rmSync(workDir, { recursive: true, force: true })
  })

  it('tracks js, css, fonts, wasm and images, stripping hashes only under assets/', () => {
    const dist = join(workDir, 'dist')
    mkdirSync(join(dist, 'assets'), { recursive: true })
    mkdirSync(join(dist, 'img/icons'), { recursive: true })

    const jsContent = 'console.log("hello")\n'.repeat(50)
    const svgContent = '<svg></svg>'
    writeFileSync(join(dist, 'assets/index-AbCd1234.js'), jsContent)
    writeFileSync(join(dist, 'assets/index-EfGh5678.css'), 'body{color:red}\n'.repeat(50))
    writeFileSync(
      join(dist, 'assets/roboto-latin-400-normal-12345678.woff2'),
      Buffer.alloc(4096, 1)
    )
    writeFileSync(join(dist, 'assets/worker-a1b2c3d4.wasm'), Buffer.alloc(2048, 2))
    // Static files outside assets/ must not have 8-char suffixes stripped
    writeFileSync(join(dist, 'img/icons/icon-animated.svg'), svgContent)
    // Ignored files
    writeFileSync(join(dist, 'robots.txt'), 'User-agent: *')
    writeFileSync(join(dist, 'index.html'), '<html></html>')

    const out = join(workDir, 'manifest.json')
    runTool(['generate', dist, out])

    const { entries } = JSON.parse(readFileSync(out, 'utf8')) as { entries: Record<string, number> }

    expect(Object.keys(entries).sort()).toEqual([
      'assets/index-*.css',
      'assets/index-*.js',
      'assets/roboto-latin-400-normal-*.woff2',
      'assets/worker-*.wasm',
      'img/icons/icon-animated.svg'
    ])
    // Fonts, wasm and images are stored as raw bytes (not gzipped)
    expect(entries['assets/roboto-latin-400-normal-*.woff2']).toBe(4096)
    expect(entries['assets/worker-*.wasm']).toBe(2048)
    expect(entries['img/icons/icon-animated.svg']).toBe(Buffer.byteLength(svgContent))
    // Compressible JS is smaller than raw length
    expect(entries['assets/index-*.js']).toBeLessThan(Buffer.byteLength(jsContent))
  })

  it('renders category summary, notable changes, and collapses minor changes', () => {
    const baseFile = join(workDir, 'base.json')
    const headFile = join(workDir, 'head.json')

    writeFileSync(
      baseFile,
      JSON.stringify({
        entries: {
          'assets/index-*.js': 100_000,
          'assets/index-*.css': 20_000,
          'assets/raleway-latin-400-normal-*.woff2': 22_000,
          'assets/roboto-latin-400-normal-*.woff2': 20_000
        }
      })
    )
    writeFileSync(
      headFile,
      JSON.stringify({
        entries: {
          'assets/index-*.js': 100_005,
          'assets/index-*.css': 19_980,
          'assets/roboto-latin-400-normal-*.woff2': 20_000
        }
      })
    )

    const report = runTool(['compare', baseFile, headFile])

    expect(report).toContain('## Bundle size report')
    expect(report).toContain(
      '**Total:** 158.2 kB → 136.7 kB (**-21.5 kB**, -13.6%) · 4 → 3 assets (-1)'
    )
    expect(report).toContain('| Fonts | 2 → 1 (-1) | 41.0 kB | 19.5 kB | **-21.5 kB (-52.4%)** |')
    expect(report).toContain('`assets/raleway-latin-400-normal-*.woff2` *(removed)*')
    expect(report).toContain('<details>')
    expect(report).toContain('<summary>2 more changed assets</summary>')
    expect(report).not.toContain('(-0.0%)')
  })

  it('caps visible notable rows at 15 and moves overflow into details', () => {
    const baseEntries: Record<string, number> = {}
    const headEntries: Record<string, number> = {}

    for (let i = 1; i <= 18; i++) {
      const key = `assets/font-${String(i).padStart(2, '0')}-*.woff2`
      headEntries[key] = 2000 + i * 100
    }

    const baseFile = join(workDir, 'base.json')
    const headFile = join(workDir, 'head.json')
    writeFileSync(baseFile, JSON.stringify({ entries: baseEntries }))
    writeFileSync(headFile, JSON.stringify({ entries: headEntries }))

    const report = runTool(['compare', baseFile, headFile])

    expect(report).toContain('### Notable changes (top 15 of 18)')
    expect(report).toContain('`assets/font-18-*.woff2` *(added)*')
    expect(report).toContain('<summary>3 more changed assets</summary>')
  })

  it('collapses all rows when only minor changes exist', () => {
    const baseFile = join(workDir, 'base.json')
    const headFile = join(workDir, 'head.json')

    writeFileSync(baseFile, JSON.stringify({ entries: { 'assets/index-*.js': 10_000 } }))
    writeFileSync(headFile, JSON.stringify({ entries: { 'assets/index-*.js': 10_012 } }))

    const report = runTool(['compare', baseFile, headFile])

    expect(report).not.toContain('### Notable changes')
    expect(report).toContain('<summary>1 minor asset change (< 1 kB)</summary>')
  })

  it('reports cleanly when no assets changed', () => {
    const file = join(workDir, 'same.json')
    writeFileSync(file, JSON.stringify({ entries: { 'assets/index-*.js': 1024 } }))

    const report = runTool(['compare', file, file])

    expect(report).toContain('No asset size changes detected across 1 assets (1.0 kB total).')
  })

  it('counts files that share a name once hashes are stripped', () => {
    const dist = join(workDir, 'dist')
    const baseFile = join(workDir, 'base.json')
    const headFile = join(workDir, 'head.json')
    mkdirSync(join(dist, 'assets'), { recursive: true })

    writeFileSync(join(dist, 'assets/state-AbCd1234.js'), 'console.log(1)')
    runTool(['generate', dist, baseFile])
    writeFileSync(join(dist, 'assets/state-EfGh5678.js'), 'console.log(2)')
    runTool(['generate', dist, headFile])

    const report = runTool(['compare', baseFile, headFile])

    expect(report).toContain('1 → 2 assets (+1)')
    expect(report).toContain('| JS | 1 → 2 (+1) |')
    expect(report).toContain('2 assets compared, 1 changed.')
  })

  it('reports count-only changes when aggregate size is unchanged', () => {
    const baseDist = join(workDir, 'base-dist')
    const headDist = join(workDir, 'head-dist')
    const baseFile = join(workDir, 'base.json')
    const headFile = join(workDir, 'head.json')
    mkdirSync(join(baseDist, 'assets'), { recursive: true })
    mkdirSync(join(headDist, 'assets'), { recursive: true })

    writeFileSync(join(baseDist, 'assets/worker-AbCd1234.wasm'), Buffer.alloc(1000, 1))
    runTool(['generate', baseDist, baseFile])
    writeFileSync(join(headDist, 'assets/worker-AbCd1234.wasm'), Buffer.alloc(600, 1))
    writeFileSync(join(headDist, 'assets/worker-EfGh5678.wasm'), Buffer.alloc(400, 2))
    runTool(['generate', headDist, headFile])

    const report = runTool(['compare', baseFile, headFile])

    expect(report).toContain('**Total:** 1000 B → 1000 B (**±0 B**) · 1 → 2 assets (+1)')
    expect(report).toContain('| Wasm | 1 → 2 (+1) | 1000 B | 1000 B | ±0 B |')
    expect(report).toContain('2 assets compared, 1 changed.')
  })

  it('rejects malformed manifests', () => {
    const badEntry = join(workDir, 'bad-entry.json')
    const badFiles = join(workDir, 'bad-files.json')
    const good = join(workDir, 'good.json')
    writeFileSync(badEntry, JSON.stringify({ entries: { 'assets/index-*.js': 'oops' } }))
    writeFileSync(
      badFiles,
      JSON.stringify({
        entries: { 'assets/index-*.js': 1024 },
        files: { 'assets/index-*.js': 0 }
      })
    )
    writeFileSync(good, JSON.stringify({ entries: { 'assets/index-*.js': 1024 } }))

    expect(() => runTool(['compare', badEntry, good])).toThrow()
    expect(() => runTool(['compare', badFiles, good])).toThrow()
  })
})
