import { useState } from 'react'

interface Msg {
  id: number
  role: 'user' | 'assistant'
  text: string
}

const INITIAL: Msg[] = [
  { id: 1, role: 'user', text: '帮我看看这个布局是怎么做的' },
  {
    id: 2,
    role: 'assistant',
    text: '外层撑满负责滚动，内层限宽居中。输入框不是独立的一块，而是 sticky 贴在滚动区底部，所以滚动条会一直延伸到底。'
  },
  { id: 3, role: 'user', text: '那消息不会被输入框挡住吗' },
  {
    id: 4,
    role: 'assistant',
    text: '输入框有实心背景，消息从它下面滚过去就被遮住了。它本身还占着内容流的最后一行，所以滚到底时最后一条消息正好露在它上方。'
  },
  { id: 5, role: 'user', text: '明白了，再多发几条看看滚动' },
  {
    id: 6,
    role: 'assistant',
    text: '你可以在下面随便发消息，多到超过一屏，就能看到滚动条贯穿整个右侧，包括输入框那一段。'
  }
]

export default function SettingIndex(): React.JSX.Element {
  const [messages, setMessages] = useState<Msg[]>(INITIAL)
  const [text, setText] = useState('')

  function send(): void {
    const value = text.trim()
    if (value === '') return
    setMessages((prev) => [...prev, { id: Date.now(), role: 'user', text: value }])
    setText('')
  }

  return (
    // 整个页面：占满高度、纵向两段（顶栏 + 滚动区），自己不滚动
    <div className="flex h-full flex-col overflow-hidden">
      {/* 1. 顶栏：固定，不参与滚动 */}
      <header className="flex-none border-b border-border">
        <div className="mx-auto w-full max-w-3xl px-6 py-4">
          <h1 className="text-sm font-medium text-foreground">对话</h1>
        </div>
      </header>

      {/* 2. 滚动区：消息和输入框都在这层里面，滚动条因此贯穿到底 */}
      <div
        className={[
          'flex min-h-0 flex-1 flex-col overflow-y-auto',
          // 预留滚动条槽位，内容多少都不左右跳
          '[scrollbar-gutter:stable]',
          // 轨道 8px，thumb 用 2px 透明边框缩到 4px，两端留白
          '[&::-webkit-scrollbar]:w-2',
          '[&::-webkit-scrollbar-track]:bg-transparent',
          '[&::-webkit-scrollbar-corner]:bg-transparent',
          // 圆头 + 半透明，hover 加深
          '[&::-webkit-scrollbar-thumb]:rounded-full',
          '[&::-webkit-scrollbar-thumb]:border-2',
          '[&::-webkit-scrollbar-thumb]:border-transparent',
          '[&::-webkit-scrollbar-thumb]:bg-clip-content',
          '[&::-webkit-scrollbar-thumb]:bg-foreground/20',
          '[&::-webkit-scrollbar-thumb:hover]:bg-foreground/35'
        ].join(' ')}
      >
        {/* 2.1 消息：限宽居中 */}
        <div className="mx-auto w-full max-w-3xl flex-1 px-6 pt-6">
          <div className="flex flex-col gap-4 pb-6">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-foreground'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 2.2 输入区：sticky 贴在滚动区底部，全宽，内部再限宽对齐 */}
        <div className="sticky bottom-0 mt-auto bg-background [overflow-anchor:none]">
          <div className="mx-auto w-full max-w-3xl px-6 pt-2 pb-4">
            <div className="flex items-end gap-2">
              <textarea
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    send()
                  }
                }}
                placeholder="发消息…（Enter 发送，Shift+Enter 换行）"
                className="max-h-40 min-h-9 flex-1 resize-none rounded-xl border border-border bg-transparent px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring"
              />
              <button
                type="button"
                disabled={text.trim() === ''}
                onClick={send}
                className="h-9 shrink-0 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
              >
                发送
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
