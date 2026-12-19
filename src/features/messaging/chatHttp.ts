import { useEffect, useState } from 'react'

export async function chatRequest<T>(account: string, path = '', options: RequestInit = {}): Promise<T> {
  return workspaceRequest<T>(account, '/api/chat' + path, options)
}

export async function workspaceRequest<T>(account: string, path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: { 'X-Qynesis-Demo-Account': account, ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || result === null) throw new Error(result?.error ?? 'The chat server could not be reached.')
  return result as T
}

export function useChatPoll<T>(account: string, path: string, revision: number, merge?: (current: T | null, next: T) => T) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      try {
        const response = await chatRequest<T>(account, path, { signal: controller.signal })
        if (!controller.signal.aborted) {
          setData((current) => merge ? merge(current, response) : response)
          setError('')
        }
      } catch (problem) {
        if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : 'Could not load chat.')
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(poll, document.hidden ? 12_000 : 3_000)
      }
    }
    void poll()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [account, path, revision, merge])

  return { data, setData, error }
}
