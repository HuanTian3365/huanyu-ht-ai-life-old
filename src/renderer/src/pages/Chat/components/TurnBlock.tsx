import { Bubble, BubbleContent } from '@renderer/components/ui/bubble'
import { Message, MessageContent } from '@renderer/components/ui/message'
import type { ContentBlock, MessageStatus } from '@shared/types/newMessages'
import MessageBlockError from './MessageBlockError'
import MessageBlockReasoning from './MessageBlockReasoning'
import MessageBlockText from './MessageBlockText'
import MessageBlockTool from './MessageBlockTool'
import MessageBlockUnknown from './MessageBlockUnknown'

interface Props {
  block: ContentBlock
}

/** 把轮状态折成工具块认识的三态 */
function toToolStatus(status: MessageStatus): 'running' | 'done' | 'error' {
  if (status === 'running') return 'running'
  if (status === 'error') return 'error'
  return 'done'
}

/** 轮内的一个块：按类型挑对应的展示组件 */
export default function TurnBlock({ block }: Props): React.JSX.Element | null {
  switch (block.type) {
    /** 轮内插入：和发起一样右对齐，标出来以便区分 */
    case 'user':
      return (
        <Message align="end">
          <MessageContent>
            <div className="flex w-full min-w-0 flex-col items-end gap-1">
              {block.expandInfo?.insertFlag === true && (
                <span className="text-xs text-muted-foreground">插入</span>
              )}
              <Bubble align="end" variant="muted">
                <BubbleContent>
                  <MessageBlockText text={block.content} role="user" />
                </BubbleContent>
              </Bubble>
            </div>
          </MessageContent>
        </Message>
      )

    /** 正文：思考挂在上面，没有就不显示 */
    case 'assistant':
      return (
        <div className="flex flex-col gap-2">
          {block.reasoning !== undefined && (
            <MessageBlockReasoning text={block.reasoning.content} />
          )}
          <MessageBlockText text={block.content} role="assistant" />
        </div>
      )

    /** 只有思考、没有正文的那一步（工具循环） */
    case 'reasoning':
      return <MessageBlockReasoning text={block.content} />

    case 'tool':
      return (
        <MessageBlockTool
          block={{
            type: 'tool',
            id: block.id,
            name: block.name,
            args: block.args,
            result: block.result,
            status: toToolStatus(block.status)
          }}
        />
      )

    case 'error':
      return <MessageBlockError source={block.source} message={block.message} />

    case 'unknown':
      return <MessageBlockUnknown rawType={block.rawType} raw={block.raw} />

    case 'system':
      return <div className="text-center text-xs text-muted-foreground">{block.content}</div>

    default:
      return null
  }
}
