#!/usr/bin/env node
// Bundle size manifest generator + comparator, used by the CI bundle-size report.
//
// Usage:
//   node tools/bundle-size.mjs generate <dist-dir> <out.json>
//   node tools/bundle-size.mjs compare <base.json> <head.json>
//
// No dependencies — only node:fs, node:path and node:zlib.
// JS and CSS sizes are gzip'd; fonts, images and wasm are measured as raw bytes,
// matching which asset types server/nginx/default.conf.template compresses.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

// Vite/rolldown content hashes are always 8 chars of [A-Za-z0-9_-], immediately
// before the extension (e.g. `setupMonaco-BGNH_NaM.js` -> `setupMonaco-*.js`).
// Stripping exactly 8 (not "8 or more") avoids false-positives on names that
// merely end in enough letters, e.g. `editor.worker-D9zwrD0f.js`'s `.worker` part.
const HASH_RE = /-[\w-]{8}(\.[a-z0-9]+)$/

const CATEGORIES = [
  { id: 'js', label: 'JS', extensions: new Set(['.js']), gzip: true },
  { id: 'css', label: 'CSS', extensions: new Set(['.css']), gzip: true },
  { id: 'fonts', label: 'Fonts', extensions: new Set(['.woff2', '.woff', '.ttf']), gzip: false },
  { id: 'wasm', label: 'Wasm', extensions: new Set(['.wasm']), gzip: false },
  {
    id: 'images',
    label: 'Images',
    extensions: new Set(['.svg', '.png', '.webp', '.ico', '.jpg', '.jpeg']),
    gzip: false
  }
]

const EXT_TO_CATEGORY = new Map(
  CATEGORIES.flatMap(category => [...category.extensions].map(ext => [ext, category]))
)

const NOTABLE_DELTA_BYTES = 1024
const MAX_VISIBLE_ROWS = 15

function stripHash(relDir, filename) {
  // Only Vite-emitted files under `assets/` carry content hashes; leaving
  // static `public/` paths untouched prevents false matches on names like
  // `icon-animated.svg`.
  if (relDir !== 'assets' && !relDir.startsWith('assets/')) return filename

  return filename.replace(HASH_RE, '-*$1')
}

function getCategory(key) {
  return EXT_TO_CATEGORY.get(extname(key).toLowerCase()) ?? null
}

function walk(distDir) {
  const entries = {}
  const files = {}

  for (const entry of readdirSync(distDir, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue

    const category = getCategory(entry.name)
    if (!category) continue

    const full = join(entry.parentPath, entry.name)
    const raw = readFileSync(full)
    const size = category.gzip ? gzipSync(raw, { level: 9 }).length : raw.length
    const relDir = relative(distDir, entry.parentPath).split(sep).join('/')
    const key = (relDir ? `${relDir}/` : '') + stripHash(relDir, entry.name)

    // A hash collision after stripping (unlikely, but not impossible for tiny
    // chunks) would silently overwrite — sum instead so nothing goes missing.
    entries[key] = (entries[key] ?? 0) + size
    files[key] = (files[key] ?? 0) + 1
  }

  return { entries, files }
}

function generate(distDir, outFile) {
  const { entries, files } = walk(distDir)
  const manifest = { generatedAt: new Date().toISOString(), entries, files }

  writeFileSync(outFile, JSON.stringify(manifest, null, 2))

  const count = Object.keys(entries).length
  console.error(`Wrote ${count} entries to ${outFile}`)
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B'

  const units = ['B', 'kB', 'MB']
  let value = Math.abs(bytes)
  let unit = 0

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }

  const formatted = unit === 0 ? String(Math.round(value)) : value.toFixed(1)

  return `${bytes < 0 ? '-' : ''}${formatted} ${units[unit]}`
}

function formatDelta(bytes) {
  if (bytes === 0) return '±0 B'

  return `${bytes > 0 ? '+' : ''}${formatBytes(bytes)}`
}

function formatPercent(base, delta) {
  if (!base || delta === 0) return ''

  const pct = (delta / base) * 100
  if (Math.abs(pct) < 0.05) return ''

  const sign = pct > 0 ? '+' : ''

  return `${sign}${pct.toFixed(1)}%`
}

function formatDeltaWithPercent(base, delta) {
  const pct = formatPercent(base, delta)

  return pct ? `${formatDelta(delta)} (${pct})` : formatDelta(delta)
}

function formatCount(baseCount, headCount) {
  if (baseCount === headCount) return String(headCount)

  const diff = headCount - baseCount

  return `${baseCount} → ${headCount} (${diff > 0 ? '+' : ''}${diff})`
}

function formatAssetRow(row) {
  const label =
    row.status === 'added'
      ? `\`${row.key}\` *(added)*`
      : row.status === 'removed'
        ? `\`${row.key}\` *(removed)*`
        : `\`${row.key}\``
  const baseCell = row.baseSize == null ? '—' : formatBytes(row.baseSize)
  const headCell = row.headSize == null ? '—' : formatBytes(row.headSize)
  const deltaCell =
    row.status === 'changed'
      ? formatDeltaWithPercent(row.baseSize, row.delta)
      : formatDelta(row.delta)

  return `| ${label} | ${baseCell} | ${headCell} | ${deltaCell} |`
}

// A malformed (or older-format) manifest would flow through as NaN and publish a
// table of `NaN B` cells on a green check. Fail instead.
function readManifest(file) {
  const { entries, files = {} } = JSON.parse(readFileSync(file, 'utf8'))

  if (entries === null || typeof entries !== 'object' || Array.isArray(entries)) {
    throw new Error(`${file}: "entries" is not an object`)
  }

  for (const [key, value] of Object.entries(entries)) {
    if (!Number.isFinite(value)) {
      throw new Error(
        `${file}: entry "${key}" is not a byte count (got ${JSON.stringify(value)}) — manifest is malformed, or was written by an incompatible version of this tool`
      )
    }
  }

  if (files === null || typeof files !== 'object' || Array.isArray(files)) {
    throw new Error(`${file}: "files" is not an object`)
  }

  for (const [key, value] of Object.entries(files)) {
    if (!Number.isInteger(value) || value < 1) {
      throw new Error(
        `${file}: file count for "${key}" is not a positive integer (got ${JSON.stringify(value)})`
      )
    }
  }

  return { entries, files }
}

function sumBy(rows, field) {
  return rows.reduce((sum, row) => sum + (row[field] ?? 0), 0)
}

function compare(baseFile, headFile) {
  const { entries: base, files: baseFiles } = readManifest(baseFile)
  const { entries: head, files: headFiles } = readManifest(headFile)

  const keys = new Set([...Object.keys(base), ...Object.keys(head)])

  const rows = [...keys].map(key => {
    const baseSize = base[key] ?? null
    const headSize = head[key] ?? null
    const delta = (headSize ?? 0) - (baseSize ?? 0)
    const status = baseSize == null ? 'added' : headSize == null ? 'removed' : 'changed'
    const categoryId = getCategory(key)?.id ?? 'other'
    // Several files can share a key once their hashes are stripped
    const baseCount = baseSize == null ? 0 : (baseFiles[key] ?? 1)
    const headCount = headSize == null ? 0 : (headFiles[key] ?? 1)

    return { key, baseSize, headSize, baseCount, headCount, delta, status, categoryId }
  })

  const changed = rows
    .filter(row => row.delta !== 0 || row.status !== 'changed' || row.baseCount !== row.headCount)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.key.localeCompare(b.key))

  const baseCount = sumBy(rows, 'baseCount')
  const headCount = sumBy(rows, 'headCount')
  const totalBase = sumBy(rows, 'baseSize')
  const totalHead = sumBy(rows, 'headSize')
  const totalDelta = totalHead - totalBase
  const comparedCount = rows.reduce((sum, row) => sum + Math.max(row.baseCount, row.headCount), 0)

  const lines = []

  lines.push('## Bundle size report')
  lines.push('')

  if (changed.length === 0) {
    lines.push(
      `No asset size changes detected across ${headCount} assets (${formatBytes(totalHead)} total).`
    )
  } else {
    const countDiff = headCount - baseCount
    const countSummary =
      countDiff === 0
        ? `${headCount} assets`
        : `${baseCount} → ${headCount} assets (${countDiff > 0 ? '+' : ''}${countDiff})`

    const totalPct = formatPercent(totalBase, totalDelta)
    const totalSummaryDelta = totalPct
      ? `**${formatDelta(totalDelta)}**, ${totalPct}`
      : `**${formatDelta(totalDelta)}**`

    lines.push(
      `**Total:** ${formatBytes(totalBase)} → ${formatBytes(totalHead)} (${totalSummaryDelta}) · ${countSummary}`
    )
    lines.push('')
    lines.push('| Category | Files | Base | Head | Δ |')
    lines.push('|---|---:|---:|---:|---:|')

    const summaryCategories = [...CATEGORIES, { id: 'other', label: 'Other' }]

    for (const category of summaryCategories) {
      const catRows = rows.filter(row => row.categoryId === category.id)
      if (catRows.length === 0) continue

      const catBaseCount = sumBy(catRows, 'baseCount')
      const catHeadCount = sumBy(catRows, 'headCount')
      const catBase = sumBy(catRows, 'baseSize')
      const catHead = sumBy(catRows, 'headSize')
      const catDelta = catHead - catBase
      const deltaText = formatDeltaWithPercent(catBase, catDelta)
      const formattedDelta =
        Math.abs(catDelta) >= NOTABLE_DELTA_BYTES ? `**${deltaText}**` : deltaText

      lines.push(
        `| ${category.label} | ${formatCount(catBaseCount, catHeadCount)} | ${formatBytes(catBase)} | ${formatBytes(catHead)} | ${formattedDelta} |`
      )
    }

    lines.push(
      `| **Total** | **${formatCount(baseCount, headCount)}** | **${formatBytes(totalBase)}** | **${formatBytes(totalHead)}** | **${formatDeltaWithPercent(totalBase, totalDelta)}** |`
    )

    const notable = changed.filter(
      row =>
        Math.abs(row.delta) >= NOTABLE_DELTA_BYTES ||
        row.status === 'added' ||
        row.status === 'removed'
    )
    const visible = notable.slice(0, MAX_VISIBLE_ROWS)
    const visibleKeys = new Set(visible.map(row => row.key))
    const hidden = changed.filter(row => !visibleKeys.has(row.key))

    if (visible.length > 0) {
      lines.push('')
      lines.push(
        notable.length > MAX_VISIBLE_ROWS
          ? `### Notable changes (top ${visible.length} of ${notable.length})`
          : '### Notable changes'
      )
      lines.push('')
      lines.push('| Asset | Base | Head | Δ |')
      lines.push('|---|---:|---:|---:|')

      for (const row of visible) {
        lines.push(formatAssetRow(row))
      }
    }

    if (hidden.length > 0) {
      const summary =
        visible.length === 0
          ? `${hidden.length} minor asset ${hidden.length === 1 ? 'change' : 'changes'} (< 1 kB)`
          : `${hidden.length} more changed ${hidden.length === 1 ? 'asset' : 'assets'}`

      lines.push('')
      lines.push('<details>')
      lines.push(`<summary>${summary}</summary>`)
      lines.push('')
      lines.push('| Asset | Base | Head | Δ |')
      lines.push('|---|---:|---:|---:|')

      for (const row of hidden) {
        lines.push(formatAssetRow(row))
      }

      lines.push('')
      lines.push('</details>')
    }
  }

  lines.push('')
  lines.push(
    `<sub>${comparedCount} assets compared, ${changed.length} changed. JS and CSS are gzipped (level 9); fonts, images, and wasm are raw bytes.</sub>`
  )

  console.log(lines.join('\n'))
}

const [, , command, ...args] = process.argv

switch (command) {
  case 'generate': {
    const [distDir, outFile] = args
    if (!distDir || !outFile) {
      console.error('Usage: bundle-size.mjs generate <dist-dir> <out.json>')
      process.exit(1)
    }
    generate(distDir, outFile)
    break
  }

  case 'compare': {
    const [baseFile, headFile] = args
    if (!baseFile || !headFile) {
      console.error('Usage: bundle-size.mjs compare <base.json> <head.json>')
      process.exit(1)
    }
    compare(baseFile, headFile)
    break
  }

  default:
    console.error('Usage: bundle-size.mjs <generate|compare> ...')
    process.exit(1)
}
