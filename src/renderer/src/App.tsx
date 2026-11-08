import { useEffect, useRef, useState } from 'react'

type Msg = { role: 'user' | 'assistant'; text: string }

function App(): React.JSX.Element {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  // ① 启动时读历史，证明“关掉重开还在”
  useEffect(() => {
    window.api.chat.history().then((events) => {
      setMsgs(
        events.map((e) => ({
          role: e.kind === 'user_message' ? 'user' : 'assistant',
          text: String(e.payload.text ?? '')
        }))
      )
    })
  }, [])

  // ② 订阅流式 token（cleanup 必须返回）
  useEffect(() => {
    const off = window.api.chat.onToken((chunk) => {
      setMsgs((prev) => {
        const next = [...prev]
        const last = next[next.length - 1]
        if (last?.role === 'assistant') {
          next[next.length - 1] = { ...last, text: last.text + chunk }
        }
        return next
      })
    })
    return off
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [msgs])

  async function send(): Promise<void> {
    const text = input.trim()
    if (!text || streaming) return
    setInput('')
    setStreaming(true)
    setMsgs((prev) => [...prev, { role: 'user', text }, { role: 'assistant', text: '' }])

    const res = await window.api.chat.send(text)
    setStreaming(false)

    if (!res.ok) {
      setMsgs((prev) => {
        const next = [...prev]
        const last = next[next.length - 1]
        if (last?.role === 'assistant') {
          next[next.length - 1] = { ...last, text: `⚠️ ${res.error ?? '未知错误'}` }
        }
        return next
      })
    }
  }

  return (
    <div
      style={{
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        boxSizing: 'border-box'
      }}
    >
      <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', marginBottom: 12 }}>
        {msgs.map((m, i) => (
          <div key={i} style={{ margin: '6px 0', textAlign: m.role === 'user' ? 'right' : 'left' }}>
            <span
              style={{
                display: 'inline-block',
                padding: '6px 10px',
                borderRadius: 8,
                background: m.role === 'user' ? '#3b6ef6' : '#2a2a2e'
              }}
            >
              {m.text || '…'}
            </span>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void send()
          }}
          placeholder="说点什么…"
          style={{ flex: 1, padding: 8 }}
        />
        <button onClick={() => void send()} disabled={streaming}>
          发送
        </button>
        <button onClick={() => window.api.chat.abort()} disabled={!streaming}>
          停
        </button>
      </div>
    </div>
  )
}

export default App
