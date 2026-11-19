import { Bubble, BubbleContent } from '@renderer/components/ui/bubble'
import { Message, MessageContent, MessageFooter } from '@renderer/components/ui/message'
import type { ChatMessage } from '@shared/types/messages'
import MessageBlocks from './MessageBlocks'

interface Props {
  message: ChatMessage
}

/** Unix 毫秒 → HH:mm */
function formatTime(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export default function MessageItem({ message }: Props): React.JSX.Element {
  // system 不套气泡，居中灰字
  if (message.role === 'system') {
    return (
      <div className="text-center text-xs text-muted-foreground">
        <MessageBlocks blocks={message.content} role={message.role} />
      </div>
    )
  }

  const isUser = message.role === 'user'
  const isTool = message.role === 'tool'

  return (
    <Message align={isUser ? 'end' : 'start'}>
      <MessageContent className="gap-1">
        {isTool && <div className="text-xs text-muted-foreground">工具结果</div>}
        <Bubble align={isUser ? 'end' : 'start'} variant={isUser ? 'muted' : 'outline'}>
          <BubbleContent className={isTool ? 'font-mono text-sm' : undefined}>
            <MessageBlocks blocks={message.content} role={message.role} />
          </BubbleContent>
        </Bubble>
        <MessageFooter className={isUser ? 'px-0 flex gap-2 flex-row-reverse' : 'px-0 flex gap-2'}>
          {formatTime(message.createdAt)}
        </MessageFooter>
      </MessageContent>
    </Message>
  )
}
