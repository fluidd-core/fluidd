import { gte, valid } from 'semver'

const gitSuffixRegexp = /(-g[\da-f]+)?(-dirty)?$/
const leadingZerosRegexp = /\b0+(?=\d)/g

const normalizeVersion = (version: string): string => {
  // semver ranks `386-g1a2b3c4` as text, always above a number, so keep only the commit count.
  // It also rejects leading zeros, as in Kalico's `v2026.06.00`
  const baseVersion = version.replace(gitSuffixRegexp, '').replace(leadingZerosRegexp, '')

  return baseVersion.includes('-') ? baseVersion : `${baseVersion}-0`
}

/**
 * Compares a `git describe` version (`v0.12.0-386-g1a2b3c4`) with a minimum one (`v0.12.0-387`).
 * Unknown version formats are never outdated.
 */
const isVersionOutdated = (version: string, minVersion: string): boolean => {
  const normalizedVersion = normalizeVersion(version)

  return valid(normalizedVersion) != null && !gte(normalizedVersion, normalizeVersion(minVersion))
}

export default isVersionOutdated
