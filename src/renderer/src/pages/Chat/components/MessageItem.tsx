import { Bubble, BubbleContent } from '@renderer/components/ui/bubble'
import { Message, MessageContent } from '@renderer/components/ui/message'
import type { MessageView } from '@shared/types/messages'
import MessageBlocks from './MessageBlocks'

interface Props {
  message: MessageView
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

  return (
    <Message align={isUser ? 'end' : 'start'}>
      <MessageContent>
        {isUser ? (
          <Bubble align="end" variant="muted">
            <BubbleContent>
              <MessageBlocks blocks={message.content} role={message.role} />
            </BubbleContent>
          </Bubble>
        ) : (
          <MessageBlocks blocks={message.content} role={message.role} />
        )}
      </MessageContent>
    </Message>
  )
}
