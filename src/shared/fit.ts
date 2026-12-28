import type { Gpu } from './types'

export interface ImageModel { name: string; kind: 'Image' | 'Video'; vramGb: number }

/** Minimums as listed in the InvokeAI README, read December 2026. */
export const IMAGE_MODELS: ImageModel[] = [
  { name: 'Stable Diffusion 1.5', kind: 'Image', vramGb: 4 },
  { name: 'Wan 2.2', kind: 'Video', vramGb: 6 },
  { name: 'SDXL', kind: 'Image', vramGb: 8 },
  { name: 'Z-Image', kind: 'Image', vramGb: 8 },
  { name: 'FLUX.2', kind: 'Image', vramGb: 8 },
  { name: 'FLUX.1', kind: 'Image', vramGb: 10 },
  { name: 'FLUX.3', kind: 'Image', vramGb: 12 }
]

/** Largest graphics memory found, in GB, or null when it is not known. */
export function bestVramGb(gpus: Gpu[]): number | null {
  const known = gpus.flatMap((g) => (g.vramMb == null ? [] : [g.vramMb]))
  return known.length ? Math.max(...known) / 1024 : null
}

export function fits(vramGb: number | null, needGb: number): 'yes' | 'no' | 'unknown' {
  if (vramGb == null) return 'unknown'
  // Cards report slightly less than their label, such as 7.9 for 8 GB.
  return vramGb >= needGb - 0.3 ? 'yes' : 'no'
}
