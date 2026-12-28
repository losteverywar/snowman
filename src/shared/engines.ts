import type { EngineId, EngineInfo } from './types'

export const ENGINES: EngineInfo[] = [
  {
    id: 'jan', name: 'Jan', section: 'Chat', role: 'Runs AI models on this PC',
    repo: 'janhq/jan', license: 'Apache-2.0', downloadUrl: 'https://jan.ai/',
    heavy: true, needsGb: 6, defaultEndpoint: 'http://127.0.0.1:1337', stage: 2
  },
  {
    id: 'anythingllm', name: 'AnythingLLM', section: 'Knowledge', role: 'Answers questions about your documents',
    repo: 'Mintplex-Labs/anything-llm', license: 'MIT', downloadUrl: 'https://anythingllm.com/download',
    heavy: false, needsGb: 2, defaultEndpoint: 'http://127.0.0.1:3001', stage: 3
  },
  {
    id: 'invokeai', name: 'InvokeAI', section: 'Image Studio', role: 'Creates and edits images',
    repo: 'invoke-ai/InvokeAI', license: 'Apache-2.0', downloadUrl: 'https://invoke.ai/download/',
    heavy: true, needsGb: 8, defaultEndpoint: 'http://127.0.0.1:9090', stage: 4
  },
  {
    id: 'blender', name: 'Blender', section: '3D Studio', role: 'Models, animates and renders 3D scenes',
    repo: 'blender/blender', license: 'GPL-3.0', downloadUrl: 'https://www.blender.org/download/',
    heavy: true, needsGb: 4, defaultEndpoint: null, stage: 5
  }
]

export const ENGINE_IDS = ENGINES.map((e) => e.id)

export function engineInfo(id: EngineId): EngineInfo {
  return ENGINES.find((e) => e.id === id)!
}

/** Programs that should be stopped before `id` starts. */
export function conflicts(id: EngineId, running: EngineId[], oneHeavyTask: boolean): EngineId[] {
  if (!oneHeavyTask || !engineInfo(id).heavy) return []
  return running.filter((r) => r !== id && engineInfo(r).heavy)
}
