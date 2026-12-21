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

  it('renders category summary and lists all changed files by category inside details', () => {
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
          'assets/roboto-latin-400-normal-*.woff2': 20_000,
          'assets/roboto-latin-600-normal-*.woff2': 21_000
        }
      })
    )

    const report = runTool(['compare', baseFile, headFile])

    expect(report).toContain('## Bundle size report')
    expect(report).toContain('**Total:** 158.2 kB → 157.2 kB (**-1015 B**, -0.6%) · 4 assets')
    expect(report).toContain('| Fonts | 2 | 41.0 kB | 40.0 kB | -1000 B (-2.4%) |')
    expect(report).toContain('<details>')
    expect(report).toContain('<summary>Details (4 changed files)</summary>')
    expect(report).toContain('#### JS (1, +5 B)')
    expect(report).toContain('#### CSS (1, -20 B (-0.1%))')
    expect(report).toContain('#### Fonts (2, -1000 B (-2.4%))')
    expect(report).toContain('`assets/raleway-latin-400-normal-*.woff2` *(removed)*')
    expect(report).toContain('`assets/roboto-latin-600-normal-*.woff2` *(added)*')
    expect(report).not.toContain('(-0.0%)')
  })

  it('uses singular wording for a single changed file', () => {
    const baseFile = join(workDir, 'base.json')
    const headFile = join(workDir, 'head.json')

    writeFileSync(baseFile, JSON.stringify({ entries: { 'assets/index-*.js': 10_000 } }))
    writeFileSync(headFile, JSON.stringify({ entries: { 'assets/index-*.js': 10_012 } }))

    const report = runTool(['compare', baseFile, headFile])

    expect(report).toContain('<summary>Details (1 changed file)</summary>')
    expect(report).toContain('#### JS (1, +12 B (+0.1%))')
  })

  it('reports cleanly when no assets changed', () => {
    const file = join(workDir, 'same.json')
    writeFileSync(file, JSON.stringify({ entries: { 'assets/index-*.js': 1024 } }))

    const report = runTool(['compare', file, file])

    expect(report).toContain('No asset size changes detected across 1 assets (1.0 kB total).')
  })

  it('rejects malformed manifests', () => {
    const bad = join(workDir, 'bad.json')
    const good = join(workDir, 'good.json')
    writeFileSync(bad, JSON.stringify({ entries: { 'assets/index-*.js': 'oops' } }))
    writeFileSync(good, JSON.stringify({ entries: { 'assets/index-*.js': 1024 } }))

    expect(() => runTool(['compare', bad, good])).toThrow()
  })
})
