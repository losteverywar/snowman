import type { Gpu } from '../shared/types'

export interface Proc { name: string; pid: number; memMb: number }

/** Parses `tasklist /FO CSV /NH`. Memory looks like "123,456 K", with separators that vary by language. */
export function parseTasklist(text: string): Proc[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const cols = [...line.matchAll(/"([^"]*)"/g)].map((m) => m[1])
    if (cols.length < 5) return []
    return [{ name: cols[0].toLowerCase(), pid: Number(cols[1]), memMb: Number(cols[4].replace(/\D/g, '')) / 1024 }]
  })
}

/** Parses `ps -eo pid=,rss=,comm=`. */
export function parsePs(text: string): Proc[] {
  return text.split('\n').flatMap((line) => {
    const m = /^\s*(\d+)\s+(\d+)\s+(.+)$/.exec(line)
    return m ? [{ name: m[3].split('/').pop()!.toLowerCase(), pid: Number(m[1]), memMb: Number(m[2]) / 1024 }] : []
  })
}

/** Parses the JSON that the graphics card query prints: one object, or a list of them. */
export function parseGpus(text: string): Gpu[] {
  if (!text.trim()) return []
  const raw = JSON.parse(text)
  const seen = new Set<string>()
  return (Array.isArray(raw) ? raw : [raw]).flatMap((g: { name?: string; vram?: number | null }) => {
    if (!g?.name || seen.has(g.name) || /basic (display|render)|remote display/i.test(g.name)) return []
    seen.add(g.name)
    return [{ name: g.name, vramMb: g.vram ? Math.round(g.vram / 1048576) : null }]
  })
}
