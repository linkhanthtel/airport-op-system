import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { tokenStore } from '../api/client'
import { useAuth } from '../auth/AuthContext'

const LiveContext = createContext(null)

function socketUrl(token) {
  const api = import.meta.env.VITE_API_URL
  const base = api
    ? api.replace(/^http/, 'ws')
    : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`
  return `${base}/api/ws?token=${encodeURIComponent(token)}`
}

/**
 * Keeps a WebSocket open to the API. Server "changed" events invalidate the
 * matching React Query caches; "notification" events become toasts.
 */
export function LiveProvider({ children }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const [status, setStatus] = useState('offline') // offline | connecting | live | reconnecting
  const [toasts, setToasts] = useState([])
  const timers = useRef({})

  const dismiss = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id))
    clearTimeout(timers.current[id])
    delete timers.current[id]
  }, [])

  const pushToast = useCallback((note) => {
    setToasts((t) => [note, ...t.filter((x) => x.id !== note.id)].slice(0, 4))
    if (note.severity !== 'critical') {
      timers.current[note.id] = setTimeout(() => dismiss(note.id), note.severity === 'info' ? 5000 : 9000)
    }
  }, [dismiss])

  useEffect(() => {
    if (!user) return
    let ws
    let retry = 0
    let reconnectTimer
    let pingTimer
    let closed = false

    const connect = () => {
      const token = tokenStore.get()
      if (!token) return
      setStatus(retry ? 'reconnecting' : 'connecting')
      ws = new WebSocket(socketUrl(token))

      ws.onopen = () => {
        retry = 0
        setStatus('live')
        qc.invalidateQueries() // catch up on anything missed while disconnected
        pingTimer = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('ping'), 25_000)
      }
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data)
        if (msg.type === 'changed') {
          msg.resources.forEach((r) => qc.invalidateQueries({ queryKey: [r] }))
          qc.invalidateQueries({ queryKey: ['dashboard'] })
          qc.invalidateQueries({ queryKey: ['analytics'] })
        } else if (msg.type === 'notification') {
          pushToast(msg.notification)
          qc.invalidateQueries({ queryKey: ['notifications'] })
        }
      }
      ws.onclose = () => {
        clearInterval(pingTimer)
        if (closed) return
        setStatus('reconnecting')
        reconnectTimer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** retry++))
      }
    }

    connect()
    return () => {
      closed = true
      clearTimeout(reconnectTimer)
      clearInterval(pingTimer)
      ws?.close()
      setStatus('offline')
    }
  }, [user, qc, pushToast])

  return <LiveContext.Provider value={{ status, toasts, dismiss }}>{children}</LiveContext.Provider>
}

export const useLive = () => useContext(LiveContext)
