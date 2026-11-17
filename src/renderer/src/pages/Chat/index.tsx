import ChatHeader from './components/ChatHeader'
import Content from './components/Content'

export default function ChatIndex(): React.JSX.Element {
  return (
    <div className="w-full h-screen flex flex-col overflow-hidden">
      <div className="border-b border-border px-5 pt-5">
        <ChatHeader />
      </div>
      <div className="flex-1 h-full overflow-hidden">
        <Content />
      </div>
    </div>
  )
}
