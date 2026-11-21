import { Bubble, BubbleContent } from '@renderer/components/ui/bubble'
import { Message, MessageContent } from '@renderer/components/ui/message'
import type { TurnMessage } from '@shared/types/newMessages'
import MessageBlockText from './MessageBlockText'
import TurnBlock from './TurnBlock'

interface Props {
  turn: TurnMessage
}

/**
 * 一轮：发起消息（右对齐）+ 本轮的全部内容（思考、工具、插入、回复）。
 *
 * 一轮只占一个整体，内部按时间顺序排，不拆成一堆独立消息。
 */
export default function TurnItem({ turn }: Props): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      {/* 发起 */}
      {turn.user !== null && (
        <Message align="end">
          <MessageContent>
            <Bubble align="end" variant="muted">
              <BubbleContent>
                <MessageBlockText text={turn.user.content} role="user" />
              </BubbleContent>
            </Bubble>
          </MessageContent>
        </Message>
      )}

      {/* 本轮内容 */}
      {turn.items.length > 0 && (
        <div className="flex flex-col gap-2">
          {turn.items.map((block, index) => (
            <TurnBlock key={`${block.type}-${index}`} block={block} />
          ))}
        </div>
      )}
    </div>
  )
}
