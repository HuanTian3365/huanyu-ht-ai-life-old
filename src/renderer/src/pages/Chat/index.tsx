import { useParams } from 'react-router'
import ChatHeader from './components/ChatHeader'
import TurnList from './components/TurnList'
import { useTurns } from './hooks/useTurns'

/**
 * 对话页：现在只做「读历史并回显」。
 *
 * 发送、流式、排队、插入那套逻辑整体下掉了（原件在 `pages/ChatBak`），
 * 等发送链路改成轮结构再接回来。
 */
export default function ChatIndex(): React.JSX.Element {
  const { conversationId } = useParams<{ conversationId: string }>()
  const { turns, title, isLoading, error } = useTurns(conversationId ?? null)

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden">
      <div className="border-b border-border px-5 pt-5">
        <ChatHeader title={title} />
      </div>

      <div className="flex-1 overflow-y-auto px-10 py-6">
        {isLoading && (
          <div className="py-10 text-center text-sm text-muted-foreground">加载中…</div>
        )}
        {!isLoading && error !== null && (
          <div className="py-10 text-center text-sm text-destructive">{error}</div>
        )}
        {!isLoading && error === null && turns.length === 0 && (
          <div className="py-10 text-center text-sm text-muted-foreground">还没有对话内容</div>
        )}
        {!isLoading && error === null && turns.length > 0 && <TurnList turns={turns} />}
      </div>
    </div>
  )
}
