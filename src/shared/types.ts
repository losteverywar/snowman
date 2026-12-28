export type EngineId = 'jan' | 'anythingllm' | 'invokeai' | 'blender'

export interface EngineInfo {
  id: EngineId
  name: string
  section: string
  role: string
  repo: string
  license: string
  downloadUrl: string
  /** Only one heavy program should run at a time on a modest PC. */
  heavy: boolean
  /** Rough free memory to have before starting, in GB. */
  needsGb: number
  defaultEndpoint: string | null
  stage: number
}

export type RunState = 'not-found' | 'stopped' | 'running' | 'external'

export interface EngineStatus {
  id: EngineId
  state: RunState
  path: string | null
  approved: boolean
  memoryMb: number
  startedAt: number | null
  /** null when the program has no local API to check. */
  apiReachable: boolean | null
  lastError: string | null
}

export type StartResult =
  | { ok: true }
  | { ok: false; reason: 'conflict'; running: EngineId[] }
  | { ok: false; reason: 'low-memory'; freeGb: number; needsGb: number }
  | { ok: false; reason: 'error'; message: string }

export interface Gpu { name: string; vramMb: number | null }

export interface SystemInfo {
  os: string
  cpu: string
  cores: number
  totalMemMb: number
  gpus: Gpu[]
}

export interface MemorySample { at: number; usedMb: number; totalMb: number }

export interface ActivityEntry { at: number; text: string; kind: 'info' | 'warn' }

export interface Project {
  /** "owner/name" as GitHub spells it. */
  id: string
  url: string
  description: string
  stars: number
  language: string | null
  licenseId: string | null
  homepage: string | null
  pushedAt: string | null
  sizeKb: number
  archived: boolean
  topics: string[]
  readme: string
  addedAt: number
  refreshedAt: number
  notes: string
  engine: EngineId | null
}

export type KeyName = 'anthropic' | 'openai' | 'gemini' | 'anythingllm'

export interface EngineSettings { path: string | null; endpoint: string | null; approved: boolean }

export interface Settings {
  oneHeavyTask: boolean
  memoryWarning: boolean
  engines: Record<EngineId, EngineSettings>
}

export interface Snapshot {
  engines: EngineStatus[]
  memory: MemorySample[]
  activity: ActivityEntry[]
}

export type Result<T> = { ok: true; value: T } | { ok: false; message: string }

export interface StudioApi {
  snapshot(): Promise<Snapshot>
  onSnapshot(cb: (s: Snapshot) => void): () => void
  system(): Promise<SystemInfo>
  startEngine(id: EngineId, force: boolean): Promise<StartResult>
  stopEngine(id: EngineId, force: boolean): Promise<Result<null>>
  pickEnginePath(id: EngineId): Promise<Settings>
  settings(): Promise<Settings>
  saveSettings(s: Settings): Promise<Result<Settings>>
  keys(): Promise<Record<KeyName, boolean>>
  setKey(name: KeyName, value: string): Promise<Result<Record<KeyName, boolean>>>
  projects(): Promise<Project[]>
  addProject(url: string): Promise<Result<Project>>
  refreshProject(id: string): Promise<Result<Project>>
  setNotes(id: string, notes: string): Promise<void>
  removeProject(id: string): Promise<Project[]>
  openExternal(url: string): Promise<void>
}
