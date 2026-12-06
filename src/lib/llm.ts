// Optional polish with an open-source model that runs entirely in the browser (WebGPU).
// No API key, no server, no per-email cost: the model (~1 GB) downloads once and is cached.
import type { MLCEngine } from '@mlc-ai/web-llm'
import { inventedTerms } from './compose'

export const MODEL = 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC'
let engine: Promise<MLCEngine> | null = null

export const hasWebGPU = () => typeof navigator !== 'undefined' && 'gpu' in navigator

export function loadModel(onProgress: (text: string, progress: number) => void) {
  engine ??= import('@mlc-ai/web-llm').then((w) =>
    w.CreateMLCEngine(MODEL, { initProgressCallback: (r) => onProgress(r.text, r.progress) }),
  )
  engine.catch(() => (engine = null)) // let the user retry after a failed download
  return engine
}

/**
 * Rewrite the draft for flow. The model may only rephrase: any new name or number it adds is
 * caught by inventedTerms() and the rewrite is rejected, so the email stays true.
 */
export async function polish(draft: string, onProgress: (text: string, progress: number) => void) {
  const llm = await loadModel(onProgress)
  const res = await llm.chat.completions.create({
    temperature: 0.4,
    max_tokens: 300,
    messages: [
      {
        role: 'system',
        content:
          'You edit cold emails written by students to startup founders. Rewrite the email so it reads naturally and confidently, under 120 words. ' +
          'Rules: keep every fact exactly as given; do NOT add any new names, companies, numbers, achievements or claims; keep the greeting, the ask and the sign-off; no flattery, no buzzwords. Output only the email body.',
      },
      { role: 'user', content: draft },
    ],
  })
  const text = res.choices[0]?.message.content?.trim() ?? ''
  return { text, invented: inventedTerms(draft, text) }
}
