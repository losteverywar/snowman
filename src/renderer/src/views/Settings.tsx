import { useEffect, useState, type FormEvent } from 'react'
import { ENGINES } from '../../../shared/engines'
import type { EngineId, KeyName, Settings } from '../../../shared/types'
import { statusOf, useStudio } from '../studio'
import { Panel, Switch } from '../ui'

const KEYS: [KeyName, string, string][] = [
  ['anthropic', 'Claude (Anthropic)', 'For chat and Blender scripts'],
  ['openai', 'OpenAI', 'For chat and images'],
  ['gemini', 'Google Gemini', 'For chat and images'],
  ['anythingllm', 'AnythingLLM', 'Made in AnythingLLM, for Knowledge']
]

export function SettingsView() {
  const { settings, setSettings, snapshot, pick } = useStudio()
  const [error, setError] = useState<string | null>(null)

  const save = async (next: Settings) => {
    const r = await window.studio.saveSettings(next)
    setError(r.ok ? null : r.message)
    if (r.ok) setSettings(r.value)
    return r.ok
  }
  const patch = (id: EngineId, part: Partial<Settings['engines'][EngineId]>) =>
    save({ ...settings, engines: { ...settings.engines, [id]: { ...settings.engines[id], ...part } } })

  return (
    <div className="settings">
      <h1>Settings</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <Panel title="Memory">
        <Switch label="One heavy task at a time" hint="Asks before running Jan, InvokeAI or Blender together." checked={settings.oneHeavyTask} onChange={(v) => void save({ ...settings, oneHeavyTask: v })} />
        <Switch label="Warn when memory is low" hint="Checks free memory before a program starts." checked={settings.memoryWarning} onChange={(v) => void save({ ...settings, memoryWarning: v })} />
      </Panel>
      <Panel title="Programs">
        <table>
          <thead><tr><th>Program</th><th>Location</th><th>Local address</th><th>Approved</th></tr></thead>
          <tbody>{ENGINES.map((e) => {
            const s = statusOf(snapshot, e.id)
            return (
              <tr key={e.id}>
                <td>{e.name}</td>
                <td><div className="path"><span title={s.path ?? undefined}>{s.path ?? 'Not found'}</span><button onClick={() => pick(e.id)} aria-label={`Choose location for ${e.name}`}>Choose</button></div></td>
                <td>{e.defaultEndpoint ? <Endpoint name={e.name} value={settings.engines[e.id].endpoint ?? ''} save={(v) => patch(e.id, { endpoint: v || e.defaultEndpoint })} /> : <span className="dim">Not needed</span>}</td>
                <td><input type="checkbox" role="switch" aria-label={`Approve ${e.name}`} checked={settings.engines[e.id].approved} onChange={(ev) => void patch(e.id, { approved: ev.target.checked })} /></td>
              </tr>
            )
          })}</tbody>
        </table>
        <p className="dim">Only approved programs in this list can be started. Links in Projects are never run.</p>
      </Panel>
      <Keys />
    </div>
  )
}

function Endpoint({ name, value, save }: { name: string; value: string; save(v: string): Promise<boolean> }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  return <input aria-label={`Local address for ${name}`} value={text} spellCheck={false} onChange={(e) => setText(e.target.value)}
    onBlur={() => { if (text !== value) void save(text.trim()).then((ok) => { if (!ok || !text.trim()) setText(value) }) }} />
}

function Keys() {
  const [saved, setSaved] = useState<Record<KeyName, boolean> | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { void window.studio.keys().then(setSaved) }, [])
  const set = async (name: KeyName, value: string) => {
    const r = await window.studio.setKey(name, value)
    setError(r.ok ? null : r.message)
    if (r.ok) setSaved(r.value)
    return r.ok
  }
  return (
    <Panel title="API keys">
      <p className="dim">Optional, and used from stage 2 onwards. Keys are encrypted by Windows and stay on this PC. Cloud use is billed by each provider.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="keys">{KEYS.map(([name, label, hint]) => <KeyRow key={name} label={label} hint={hint} has={saved?.[name] ?? false} set={(v) => set(name, v)} />)}</ul>
    </Panel>
  )
}

function KeyRow({ label, hint, has, set }: { label: string; hint: string; has: boolean; set(v: string): Promise<boolean> }) {
  const [text, setText] = useState('')
  const submit = async (e: FormEvent) => { e.preventDefault(); if (text.trim() && (await set(text))) setText('') }
  return (
    <li><form onSubmit={submit}>
      <span>{label}<small>{hint}</small></span>
      <input type="password" autoComplete="off" aria-label={`${label} key`} placeholder={has ? 'Saved. Paste a new key to replace it' : 'Paste a key'} value={text} onChange={(e) => setText(e.target.value)} />
      <button disabled={!text.trim()}>Save</button>
      <button type="button" disabled={!has} onClick={() => void set('')}>Remove</button>
    </form></li>
  )
}
