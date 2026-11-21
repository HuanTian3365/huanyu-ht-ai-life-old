import {
  MessageScrollerProvider,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerButton,
  MessageScroller
} from '@renderer/components/ui/message-scroller'

import type { MessageView } from '@shared/types/messages'
import clsx from 'clsx'
import Composer from './Composer'
import MessageItem from './MessageItem'
import MessageLoading from './MessageLoading'

interface Props {
  messages: MessageView[]
  isLoading: boolean
  isSending: boolean
  /** 本轮是否真的在回复中（不含发送的瞬间），加载提示只看它 */
  isReplying: boolean
  error: string | null
  onSend: (text: string) => Promise<boolean>
  onAbort: () => Promise<void>
}
export default function MessageList({
  messages,
  isLoading,
  isSending,
  isReplying,
  onSend,
  onAbort
}: Props): React.JSX.Element {
  return (
    <MessageScrollerProvider autoScroll>
      <MessageScroller>
        <MessageScrollerViewport
          style={{ maskImage: 'none', WebkitMaskImage: 'none', scrollbarWidth: 'auto' }}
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
            {/* 状态区 */}
            {isLoading && (
              <div className="py-10 text-center text-sm text-muted-foreground">加载中…</div>
            )}
            {!isLoading && messages.length === 0 && (
              <div className="py-10 text-center text-sm text-muted-foreground">开始对话吧</div>
            )}

            {/* 消息区 */}
            {messages.map((m, i) => (
              <MessageScrollerItem
                key={m.id}
                messageId={m.id}
                className={clsx({
                  'mt-5': i === 0,
                  'mb-5': i === messages.length - 1 && !isReplying
                })}
              >
                <MessageItem message={m} />
                {/* 回复状态,最后一条消息显示 */}
                {isReplying && messages.length - 1 === i && <MessageLoading />}
              </MessageScrollerItem>
            ))}
            {/* 输入区 */}
            <div className="sticky bottom-0 z-10 right-0 -mx-10 mt-auto bg-background px-10 pb-5">
              <MessageScrollerButton className="data-[direction=end]:bottom-[calc(100%+0.75rem)] data-[direction=end]:right-0" />
              <Composer
                isSending={isSending}
                onSend={onSend}
                onInterrupt={() => void onAbort()}
                onQueue={() => {}}
              />
            </div>
          </MessageScrollerContent>
        </MessageScrollerViewport>
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
