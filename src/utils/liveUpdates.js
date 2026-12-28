/**
 * utils/liveUpdates.js
 * Keeps pages up to date without a reload.
 *
 *   useLiveUpdates(['tasks'], () => load(true))
 *
 * One connection per browser tab, shared by all components. The server only says
 * WHAT changed; the page then fetches its own data through the normal API.
 * If the connection is not available, everything still refreshes every 30s.
 */
import { useCallback, useEffect, useRef } from 'react'

const REFRESH_MS = 30_000   // safety net
const SILENT_MS  = 60_000   // server pings every 25s; silence means a dead line
const RETRY_MS   = 3_000

const listeners = new Set()
let connection = null       // AbortController of the open stream
let retryTimer = null
let safetyTimer = null
let lastMessage = 0

/** topics = null → refresh everything (we may have missed something) */
function notify(topics) {
  for (const l of [...listeners]) {
    if (!topics || l.topics.some(t => topics.includes(t))) l.run()
  }
}

async function connect() {
  clearTimeout(retryTimer)
  const token = localStorage.getItem('token')
  if (connection || document.hidden || !listeners.size || !token) return

  const mine = connection = new AbortController()
  lastMessage = Date.now()
  try {
    const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/live`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: mine.signal,
    })
    if (!res.ok) throw new Error(`live updates: ${res.status}`)

    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = ''
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      lastMessage = Date.now()
      buffer += value
      const messages = buffer.split('\n\n')
      buffer = messages.pop()
      for (const m of messages) {
        if (m.startsWith('data: ')) notify(JSON.parse(m.slice(6)))
      }
    }
  } catch { /* closed or unreachable — retried below */ }

  if (connection !== mine) return   // closed on purpose
  connection = null
  retryTimer = setTimeout(connect, RETRY_MS)
}

function disconnect() {
  clearTimeout(retryTimer)
  const open = connection
  connection = null
  open?.abort()
}

function onVisibility() {
  if (document.hidden) { disconnect(); return }   // background tabs hold no connection
  notify(null)
  connect()
}

function safetyRefresh() {
  if (document.hidden) return
  if (connection && Date.now() - lastMessage > SILENT_MS) disconnect()
  notify(null)
  connect()
}

function subscribe(listener) {
  listeners.add(listener)
  if (listeners.size === 1) {
    document.addEventListener('visibilitychange', onVisibility)
    safetyTimer = setInterval(safetyRefresh, REFRESH_MS)
  }
  connect()
  return () => {
    listeners.delete(listener)
    if (listeners.size) return
    document.removeEventListener('visibilitychange', onVisibility)
    clearInterval(safetyTimer)
    disconnect()
  }
}

/** Calls refresh() whenever one of the topics changes: 'tasks' | 'projects' | 'notifications' */
export function useLiveUpdates(topics, refresh) {
  const latest = useRef(refresh)
  latest.current = refresh          // always the version with the current filters
  const key = topics.join()

  useEffect(() => {
    let running = false
    let again = false
    // Never two refreshes at once; a change during one triggers exactly one more
    const run = async () => {
      if (running) { again = true; return }
      running = true
      try { await latest.current() } catch { /* the next refresh tries again */ }
      running = false
      if (again) { again = false; run() }
    }
    return subscribe({ topics: key.split(','), run })
  }, [key])
}

/**
 * Guards against a slow, older response overwriting a newer one:
 *   const isLatest = newRequest()  …await…  if (!isLatest()) return
 */
export function useLatestRequest() {
  const counter = useRef(0)
  return useCallback(() => {
    const id = ++counter.current
    return () => id === counter.current
  }, [])
}