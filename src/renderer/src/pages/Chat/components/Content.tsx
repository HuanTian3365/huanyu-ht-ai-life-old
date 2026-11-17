import * as React from 'react'
import clsx from 'clsx'

import { Bubble, BubbleContent } from '@renderer/components/ui/bubble'
import { Message, MessageContent, MessageFooter } from '@renderer/components/ui/message'
import {
  MessageScrollerProvider,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerButton,
  MessageScroller,
  MessageScrollerItem
} from '@renderer/components/ui/message-scroller'
import { useEffect, useState } from 'react'
import { Button } from '@renderer/components/ui/button'
import { CopyIcon } from 'lucide-react'
import { ChatSendStatus } from '../type'
import { agentApi } from '@renderer/lib/ipc'
import Composer from './Composer'

export default function Content(): React.JSX.Element {
  // 消息列表
  const [message, setMessage] = useState<any[]>([])
  // 发送状态
  const [sendStatus, setSendStatus] = useState<ChatSendStatus>('input')

  // 接收消息
  useEffect(() => {
    const off = window.api.onToken((token) => {
      const msg = message.slice(-1)[0]
      msg.content += token
      setMessage([...message.slice(0, -1), msg])
    })
    return off
  }, [message])

  // 提交消息
  async function handleSubmit(value: string): Promise<void> {
    setSendStatus('send')
    setMessage([
      ...message,
      // 用户消息
      {
        role: 'user',
        content: value,
        time: `${new Date().getHours()}:${new Date().getMinutes()}`,
        id: crypto.randomUUID()
      },
      // 模型消息占位
      {
        role: 'assistant',
        content: '',
        time: `${new Date().getHours()}:${new Date().getMinutes()}`,
        id: crypto.randomUUID()
      }
    ])
    // 发送消息
    try {
      await agentApi.say(value)
    } catch (e) {
      console.log(e)
    } finally {
      setSendStatus('input')
    }
  }

  function handleInterrupt(): void {
    console.log('handleInterrupt')
  }

  function handleQueue(): void {
    console.log('handleQueue')
  }

  return (
    <MessageScrollerProvider>
      <MessageScroller>
        <MessageScrollerViewport
          style={{
            maskImage: 'none',
            WebkitMaskImage: 'none',
            scrollbarWidth: 'auto'
          }}
          className={[
            'scrollbar-gutter-stable',
            '[&::-webkit-scrollbar]:w-2.5',
            '[&::-webkit-scrollbar-track]:bg-transparent',
            '[&::-webkit-scrollbar-corner]:bg-transparent',
            '[&::-webkit-scrollbar-thumb]:rounded-full',
            '[&::-webkit-scrollbar-thumb]:border-2',
            '[&::-webkit-scrollbar-thumb]:border-transparent',
            '[&::-webkit-scrollbar-thumb]:bg-clip-content',
            '[&::-webkit-scrollbar-thumb]:bg-foreground/20',
            '[&::-webkit-scrollbar-thumb:hover]:bg-foreground/35'
          ].join(' ')}
        >
          <MessageScrollerContent className="px-10">
            {message.map((msg, index) => (
              // 用户消息
              <MessageScrollerItem
                key={msg.id}
                messageId={msg.id}
                className={clsx({ 'mt-5': index === 0, 'mb-5': index === message.length - 1 })}
              >
                {msg.role === 'user' ? (
                  <Message align="end">
                    <MessageContent className="gap-1">
                      <Bubble align="end" variant="muted">
                        <BubbleContent>{msg.content}</BubbleContent>
                      </Bubble>
                      <MessageFooter className="px-0 flex gap-2 flex-row-reverse">
                        <Button variant="ghost" size="icon" aria-label="Copy" title="Copy">
                          <CopyIcon />
                        </Button>
                        <div className="w-full">{msg.time}</div>
                      </MessageFooter>
                    </MessageContent>
                  </Message>
                ) : (
                  <Message>
                    <MessageContent className="gap-1">
                      <Bubble variant="outline">
                        <BubbleContent>{msg.content}</BubbleContent>
                      </Bubble>
                      <MessageFooter className="px-0 flex gap-2">
                        <Button variant="ghost" size="icon" aria-label="Copy" title="Copy">
                          <CopyIcon />
                        </Button>
                        <div className="w-full">{msg.time}</div>
                      </MessageFooter>
                    </MessageContent>
                  </Message>
                )}
              </MessageScrollerItem>
            ))}
            <div className="sticky bottom-0 z-10 -mx-10 mt-auto bg-background px-10 pb-5">
              <MessageScrollerButton className="data-[direction=end]:bottom-[calc(100%+0.75rem)]" />
              <Composer
                sendStatus={sendStatus}
                onSend={handleSubmit}
                onInterrupt={handleInterrupt}
                onQueue={handleQueue}
              />
            </div>
          </MessageScrollerContent>
        </MessageScrollerViewport>
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
