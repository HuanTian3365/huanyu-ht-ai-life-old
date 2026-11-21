import { ChevronRightIcon } from 'lucide-react'
import { useState } from 'react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@renderer/components/ui/collapsible'
import { Bubble, BubbleContent } from '@renderer/components/ui/bubble'
import { Message, MessageContent } from '@renderer/components/ui/message'
import type { MessageView } from '@shared/types/messages'
import MessageBlocks from './MessageBlocks'

interface Props {
  message: MessageView
}

/** 工具结果超过这个长度就默认折叠 */
const TOOL_COLLAPSE_THRESHOLD = 300

/** 拼出纯文本，用来判断长度 */
function plainTextOf(message: MessageView): string {
  return message.content.map((block) => (block.type === 'text' ? block.text : '')).join('')
}

export default function MessageItem({ message }: Props): React.JSX.Element {
  // hooks 必须在任何 return 之前调用
  const [toolOpen, setToolOpen] = useState(false)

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
  const toolText = isTool ? plainTextOf(message) : ''
  const foldable = isTool && toolText.length > TOOL_COLLAPSE_THRESHOLD

  /** 气泡本体，折叠与不折叠共用 */
  const bubble = (
    <Bubble align={isUser ? 'end' : 'start'} variant={isUser ? 'muted' : 'outline'}>
      <BubbleContent className={isTool ? 'font-mono text-sm' : undefined}>
        <MessageBlocks blocks={message.content} role={message.role} />
      </BubbleContent>
    </Bubble>
  )

  return (
    <Message align={isUser ? 'end' : 'start'}>
      <MessageContent className="gap-1">
        {foldable ? (
          <Collapsible open={toolOpen} onOpenChange={setToolOpen}>
            <CollapsibleTrigger className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
              <ChevronRightIcon
                className={
                  toolOpen ? 'size-3 rotate-90 transition-transform' : 'size-3 transition-transform'
                }
              />
              工具结果（{toolText.length} 字）
            </CollapsibleTrigger>
            <CollapsibleContent>{bubble}</CollapsibleContent>
          </Collapsible>
        ) : (
          <>
            {isTool && <div className="text-xs text-muted-foreground">工具结果</div>}
            {bubble}
          </>
        )}
      </MessageContent>
    </Message>
  )
}
