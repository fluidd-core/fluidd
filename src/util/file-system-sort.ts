import { get } from 'lodash-es'
import type { TextSortOrder } from '@/store/config/types'
import type { FileBrowserEntry } from '@/store/files/types'
import { getCollator } from '@/util/intl-format-cache'
import versionStringCompare from '@/util/version-string-compare'

export const getObjectProperty = (item: unknown, path: string): unknown => {
  if (!path.includes('.')) {
    return item != null && typeof item === 'object' ? Reflect.get(item, path) : undefined
  }

  return get(item, path)
}

interface SortKeyEntry {
  raw: unknown
  num: number | null
  str: string
  prefixStr: string | null
  prefixNum: number
}

interface SortItemWrapper {
  item: FileBrowserEntry
  isDir: boolean
  keys: SortKeyEntry[]
}

const buildSortKey = (
  item: FileBrowserEntry,
  key: string,
  useNumericPrefix: boolean
): SortKeyEntry => {
  const raw = getObjectProperty(item, key)
  const num = typeof raw === 'number' && !Number.isNaN(raw) ? raw : null
  const str = num !== null ? '' : (raw?.toString() ?? '')
  let prefixStr: string | null = null
  let prefixNum = 0

  if (useNumericPrefix && num === null) {
    const match = str.match(/^\d+/)

    if (match) {
      prefixStr = match[0]
      prefixNum = +prefixStr
    }
  }

  return { raw, num, str, prefixStr, prefixNum }
}

const compareSortKeys = (
  first: SortKeyEntry,
  second: SortKeyEntry,
  textSortOrder: TextSortOrder,
  stringCollator: Intl.Collator
): number => {
  if (first.num !== null && second.num !== null) {
    return first.num - second.num
  }

  const strA = first.num !== null ? String(first.num) : first.str
  const strB = second.num !== null ? String(second.num) : second.str

  if (textSortOrder === 'numeric-prefix') {
    const prefixA = first.num !== null ? strA : first.prefixStr
    const prefixB = second.num !== null ? strB : second.prefixStr

    if (prefixA && prefixB && prefixA !== prefixB) {
      const numA = first.num !== null ? first.num : first.prefixNum
      const numB = second.num !== null ? second.num : second.prefixNum

      return numA - numB
    }
  } else if (textSortOrder === 'version') {
    return versionStringCompare(strA, strB)
  }

  return stringCollator.compare(strA, strB)
}

export const sortFileBrowserEntries = (
  items: FileBrowserEntry[],
  sortBy: string[],
  sortDesc: boolean[],
  locale: string,
  textSortOrder: TextSortOrder
): FileBrowserEntry[] => {
  if (!sortBy.length || items.length <= 1) {
    return items
  }

  const stringCollator = getCollator(locale, {
    sensitivity: 'accent',
    usage: 'sort'
  })

  const useNumericPrefix = textSortOrder === 'numeric-prefix'

  const wrapped: SortItemWrapper[] = items.map(item => ({
    item,
    isDir: item.type === 'directory',
    keys: sortBy.map(key => buildSortKey(item, key, useNumericPrefix))
  }))

  wrapped.sort((a, b) => {
    if (a.isDir && !b.isDir) return -1
    if (b.isDir && !a.isDir) return 1

    for (let i = 0; i < sortBy.length; i++) {
      const keyA = a.keys[i]
      const keyB = b.keys[i]

      if (keyA.raw === keyB.raw) {
        continue
      }

      const first = sortDesc[i] ? keyB : keyA
      const second = sortDesc[i] ? keyA : keyB

      return compareSortKeys(first, second, textSortOrder, stringCollator)
    }

    return 0
  })

  return wrapped.map(w => w.item)
}
