/** Returns "owner/name" for a GitHub repository link, or null for anything else. */
export function parseRepoUrl(input: string): string | null {
  const text = input.trim()
  const m =
    /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s]+)\/([^/\s?#]+)(?:[/?#]\S*)?$/i.exec(text) ??
    /^git@github\.com:([^/\s]+)\/([^/\s]+)$/i.exec(text)
  if (!m) return null
  const owner = m[1]
  const name = m[2].replace(/\.git$/i, '')
  if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(owner)) return null
  if (!/^[\w.-]{1,100}$/.test(name) || /^\.{1,2}$/.test(name)) return null
  return `${owner}/${name}`
}

export interface LicenseNote { tone: 'open' | 'share' | 'check'; title: string; text: string }

export function licenseNote(id: string | null): LicenseNote {
  const l = (id ?? '').toUpperCase()
  if (/^(MIT|APACHE-2\.0|BSD-|ISC|0BSD|UNLICENSE|CC0|ZLIB|BSL-1\.0)/.test(l))
    return { tone: 'open', title: 'Use it freely', text: 'You can use, change and sell what you build. Keep the license notice where the license asks for it.' }
  if (/^AGPL/.test(l))
    return { tone: 'share', title: 'Free, with strict sharing rules', text: 'Fine for personal use. If you share a changed version, or let others use it over a network, you have to share the source code too.' }
  if (/^(GPL|LGPL|MPL|EPL)/.test(l))
    return { tone: 'share', title: 'Free, with sharing rules', text: 'Fine for personal use. If you give others an app that contains this code, some or all of the source has to be shared too.' }
  return { tone: 'check', title: 'Read the license first', text: 'GitHub could not match this to a standard open-source license. Read the license file before you build on it.' }
}
