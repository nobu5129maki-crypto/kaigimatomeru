type EarEvent =
  | { type: 'progress'; progress: number; stage?: string }
  | { type: 'ready' }
  | { type: 'text'; id: number; text: string; final: boolean }
  | { type: 'error' }

export type EarHubProgress = { progress: number; stage?: string }

type HearAnswer = { id: number; text: string }

type Waiter = { resolve: (answer: HearAnswer) => void; reject: (error: Error) => void; timer: number }

let worker: Worker | null = null
let ready = false
let wantAccurate = false
let warming: Promise<void> | null = null
let warmWaiters: Array<{ resolve: () => void; reject: (error: Error) => void }> = []
let seq = 0
const pending = new Map<number, Waiter>()
const progressListeners = new Set<(update: EarHubProgress) => void>()

export function onEarHubProgress(listener: (update: EarHubProgress) => void): () => void {
  progressListeners.add(listener)
  return () => progressListeners.delete(listener)
}

function emitProgress(update: EarHubProgress): void {
  for (const listener of progressListeners) listener(update)
}

function failAll(error: Error): void {
  for (const waiter of warmWaiters) waiter.reject(error)
  warmWaiters = []
  warming = null
  for (const waiter of pending.values()) {
    window.clearTimeout(waiter.timer)
    waiter.reject(error)
  }
  pending.clear()
}

function onMessage(data: EarEvent): void {
  if (!data || typeof data !== 'object') return
  if (data.type === 'progress') {
    emitProgress({ progress: data.progress, stage: data.stage })
    return
  }
  if (data.type === 'ready') {
    ready = true
    warming = null
    for (const waiter of warmWaiters) waiter.resolve()
    warmWaiters = []
    return
  }
  if (data.type === 'error') {
    ready = false
    warming = null
    for (const waiter of warmWaiters) waiter.reject(new Error('hear'))
    warmWaiters = []
    const hearWaiters = [...pending.values()]
    for (const waiter of hearWaiters) {
      window.clearTimeout(waiter.timer)
      waiter.reject(new Error('hear'))
    }
    pending.clear()
    return
  }
  const waiter = pending.get(data.id)
  if (!waiter) return
  pending.delete(data.id)
  window.clearTimeout(waiter.timer)
  waiter.resolve({ id: data.id, text: data.text })
}

function ensureWorker(): void {
  if (worker) return
  worker = new Worker(new URL('./ear.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (event: MessageEvent<EarEvent>) => onMessage(event.data)
  worker.onerror = () => {
    ready = false
    warming = null
    worker?.terminate()
    worker = null
    failAll(new Error('worker'))
  }
}

export function isEarHubReady(): boolean {
  return ready
}

export function warmEar(options?: { accurate?: boolean }): Promise<void> {
  ensureWorker()
  if (options?.accurate) wantAccurate = true
  if (ready) return Promise.resolve()
  if (warming) return warming
  warming = new Promise<void>((resolve, reject) => {
    warmWaiters.push({ resolve, reject })
    worker?.postMessage({ type: 'warm', accurate: wantAccurate })
  })
  return warming
}

export function hearEar(
  pcm: Float32Array,
  options: { beams?: number; final?: boolean; timeoutMs?: number } = {},
): Promise<HearAnswer> {
  const beams = options.beams ?? (wantAccurate ? 2 : 1)
  const timeoutMs = options.timeoutMs ?? 240000
  return warmEar().then(
    () =>
      new Promise((resolve, reject) => {
        const id = (seq += 1)
        const copy = new Float32Array(pcm)
        const timer = window.setTimeout(() => {
          pending.delete(id)
          reject(new Error('timeout'))
        }, timeoutMs)
        pending.set(id, { resolve, reject, timer })
        worker?.postMessage(
          { type: 'hear', id, pcm: copy, final: options.final ?? true, beams },
          [copy.buffer],
        )
      }),
  )
}

export function shutdownEar(): void {
  worker?.terminate()
  worker = null
  ready = false
  wantAccurate = false
  warming = null
  failAll(new Error('closed'))
}