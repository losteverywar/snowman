import { Check, Circle } from 'lucide-react'
import { engineInfo } from '../../../shared/engines'
import { bestVramGb, fits, IMAGE_MODELS } from '../../../shared/fit'
import type { EngineId } from '../../../shared/types'
import { size, time } from '../format'
import { statusOf, useStudio } from '../studio'
import { Link, Panel, State } from '../ui'
import { EngineButton } from './EngineButtons'

const ABOUT: Record<EngineId, { lead: string; plan: [string, string][]; notes: [string, string][] }> = {
  jan: {
    lead: 'Chat with AI models that run on this PC, or with cloud models through your own key.',
    plan: [
      ['Conversations', 'Saved chats with search, and a model picker for each one.'],
      ['Local and cloud', 'Switch between a private local model and Claude, GPT or Gemini.'],
      ['Assistants', 'Reusable instructions for tasks you repeat.']
    ],
    notes: [
      ['Choose a small model', 'With 16 GB of memory, stay at about 7 to 8 billion parameters in a compressed (Q4) version. 3 to 4 billion is quicker.'],
      ['Turn on the API server', 'Jan has a local API server that other apps can use. Switch it on in Jan so this app can connect.']
    ]
  },
  anythingllm: {
    lead: 'Add PDFs, notes and web pages, then ask questions and see which source each answer came from.',
    plan: [
      ['Workspaces', 'Keep each subject or project separate, with its own documents.'],
      ['Sources', 'Open the exact passage behind an answer.'],
      ['Agents', 'Let AnythingLLM search the web or summarise for you.']
    ],
    notes: [
      ['Create an API key', 'AnythingLLM makes a developer key in its settings. Save it under Settings, API keys.'],
      ['Which model answers', 'It can use the model running in Jan, or a cloud model.']
    ]
  },
  invokeai: {
    lead: 'Describe a picture, compare the results, and continue on the canvas in InvokeAI.',
    plan: [
      ['Create', 'Prompt, size and style, with a gallery of results.'],
      ['Continue on canvas', 'Open a picture in InvokeAI to repaint or extend it.'],
      ['Send to 3D', 'Use a picture as a texture or background in Blender.']
    ],
    notes: [
      ['Model licenses', 'InvokeAI is Apache 2.0, but each image model has its own license. Some do not allow commercial use.'],
      ['Without a strong graphics card', 'InvokeAI can use OpenAI or Google Gemini instead, billed to your own account.']
    ]
  },
  blender: {
    lead: 'Describe a scene, read the script that builds it, then render it without leaving the app.',
    plan: [
      ['Describe', 'An AI model writes the Blender script for your scene.'],
      ['Check the script', 'Nothing runs until you have seen it and approved it.'],
      ['Render', 'Blender works in the background and the picture appears here.']
    ],
    notes: [
      ['Use a cloud model for scripts', 'Small local models often get 3D scripts wrong.'],
      ['Detailed editing', 'Sculpting and fine changes stay in Blender’s own window.']
    ]
  }
}

export function Section({ id }: { id: EngineId }) {
  const { snapshot, system, settings, pick } = useStudio()
  const info = engineInfo(id)
  const s = statusOf(snapshot, id)
  const about = ABOUT[id]
  const on = s.state === 'running' || s.state === 'external'
  const vram = bestVramGb(system?.gpus ?? [])
  const steps: [boolean, string, string][] = [
    [s.state !== 'not-found', 'Installed', s.path ?? 'Not found in the usual places'],
    [s.approved, 'Approved to run', s.approved ? 'You can change this in Settings' : 'Approve it in Settings'],
    [on, 'Running', s.startedAt ? `Since ${time(s.startedAt)}, using ${size(s.memoryMb)}` : on ? 'Opened outside this app' : 'Start it when you need it']
  ]
  if (s.apiReachable !== null)
    steps.push([s.apiReachable, 'Local connection', s.apiReachable ? `Something answers at ${settings.engines[id].endpoint}` : `Nothing answers at ${settings.engines[id].endpoint}`])

  return (
    <div className="section">
      <header className="lead">
        <div><h1>{info.section}</h1><p>{about.lead}</p></div>
        <EngineButton id={id} primary />
      </header>
      <div className="split">
        <div>
          <Panel title={`Coming in stage ${info.stage}`}>
            <dl className="plan">{about.plan.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
            <p className="dim">Until then, start {info.name} here and use it in its own window.</p>
          </Panel>
          {id === 'invokeai' && (
            <Panel title="What this PC can run" aside={vram ? `${vram.toFixed(1)} GB graphics memory` : 'Graphics memory not detected'}>
              <table>
                <thead><tr><th>Model</th><th>Makes</th><th className="num">Minimum</th><th>This PC</th></tr></thead>
                <tbody>{IMAGE_MODELS.map((m) => {
                  const f = fits(vram, m.vramGb)
                  return <tr key={m.name}><td>{m.name}</td><td className="dim">{m.kind}</td><td className="num">{m.vramGb} GB</td>
                    <td className={`fit ${f}`}>{{ yes: 'Meets the minimum', no: 'Not enough', unknown: 'Unknown' }[f]}</td></tr>
                })}</tbody>
              </table>
            </Panel>
          )}
          <Panel title="Good to know">
            <dl className="plan">{about.notes.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
          </Panel>
        </div>
        <aside>
          <Panel title={info.name} aside={<State status={s} />}>
            <ul className="steps">{steps.map(([ok, t, d]) => (
              <li key={t} className={ok ? 'ok' : ''}>{ok ? <Check size={16} aria-label="Done" /> : <Circle size={16} aria-label="Not yet" />}<span>{t}<small>{d}</small></span></li>
            ))}</ul>
            {s.lastError && <p className="error">{s.lastError}</p>}
            <div className="actions start"><button onClick={() => pick(id)}>Choose location</button></div>
          </Panel>
          <Panel title="Details">
            <dl className="facts">
              <div><dt>License</dt><dd>{info.license}</dd></div>
              <div><dt>Memory to have free</dt><dd>About {info.needsGb} GB</dd></div>
              <div><dt>Heavy task</dt><dd>{info.heavy ? 'Yes' : 'No'}</dd></div>
              <div><dt>Source code</dt><dd><Link href={`https://github.com/${info.repo}`}>{info.repo}</Link></dd></div>
            </dl>
          </Panel>
        </aside>
      </div>
    </div>
  )
}
