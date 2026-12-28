import { app, safeStorage } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ENGINES, ENGINE_IDS } from '../shared/engines'
import type { EngineId, KeyName, Project, Settings } from '../shared/types'

export const KEY_NAMES: KeyName[] = ['anthropic', 'openai', 'gemini', 'anythingllm']

interface Data {
  settings: Settings
  projects: Project[]
  /** Encrypted by the operating system, stored as base64. */
  keys: Partial<Record<KeyName, string>>
}

export function defaultSettings(): Settings {
  return {
    oneHeavyTask: true,
    memoryWarning: true,
    engines: Object.fromEntries(
      ENGINES.map((e) => [e.id, { path: null, endpoint: e.defaultEndpoint, approved: true }])
    ) as Settings['engines']
  }
}

let data: Data
const file = () => join(app.getPath('userData'), 'studio.json')

export function load(): void {
  data = { settings: defaultSettings(), projects: [], keys: {} }
  if (!existsSync(file())) return
  try {
    const raw = JSON.parse(readFileSync(file(), 'utf8')) as Partial<Data>
    const engines = { ...data.settings.engines }
    for (const id of ENGINE_IDS) engines[id] = { ...engines[id], ...raw.settings?.engines?.[id] }
    data = {
      settings: { ...data.settings, ...raw.settings, engines },
      projects: raw.projects ?? [],
      keys: raw.keys ?? {}
    }
  } catch {
    // Keep the unreadable file so nothing is lost, and start fresh.
    renameSync(file(), `${file()}.broken-${Date.now()}`)
  }
}

function save(): void {
  mkdirSync(app.getPath('userData'), { recursive: true })
  const tmp = `${file()}.tmp`
  writeFileSync(tmp, JSON.stringify(data, null, 2))
  renameSync(tmp, file())
}

export const settings = () => data.settings
export const projects = () => data.projects

/** Accepts only http addresses on this computer, so the app never probes other machines. */
export function isLocalEndpoint(value: string): boolean {
  try {
    const u = new URL(value)
    return u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)
  } catch {
    return false
  }
}

export function saveSettings(next: Settings): void {
  const engines = { ...data.settings.engines }
  for (const id of ENGINE_IDS) {
    const e = next.engines[id]
    if (e.endpoint && !isLocalEndpoint(e.endpoint))
      throw new Error(`${ENGINES.find((x) => x.id === id)!.name}: use a local address such as http://127.0.0.1:1337`)
    // Program paths change only through the file picker.
    engines[id] = { path: engines[id].path, endpoint: e.endpoint || null, approved: Boolean(e.approved) }
  }
  data.settings = { oneHeavyTask: Boolean(next.oneHeavyTask), memoryWarning: Boolean(next.memoryWarning), engines }
  save()
}

export function setEnginePath(id: EngineId, path: string): void {
  data.settings.engines[id].path = path
  save()
}

export function keyStatus(): Record<KeyName, boolean> {
  return Object.fromEntries(KEY_NAMES.map((k) => [k, Boolean(data.keys[k])])) as Record<KeyName, boolean>
}

export function setKey(name: KeyName, value: string): void {
  if (!KEY_NAMES.includes(name)) throw new Error('Unknown key')
  if (!value.trim()) delete data.keys[name]
  else {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('This computer cannot encrypt keys, so the key was not saved.')
    data.keys[name] = safeStorage.encryptString(value.trim()).toString('base64')
  }
  save()
}

export function putProject(p: Project): void {
  const i = data.projects.findIndex((x) => x.id.toLowerCase() === p.id.toLowerCase())
  if (i >= 0) data.projects[i] = p
  else data.projects.push(p)
  save()
}

export function dropProject(id: string): void {
  data.projects = data.projects.filter((p) => p.id !== id)
  save()
}
