import { useState } from 'react'
import Content from './components/Content'
import Header from './components/Header'
import Input from './components/Input'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  context: string
  time: string
}

export default function ChatIndex(): React.JSX.Element {
  const [message, setMessage] = useState<ChatMessage[]>([])
  return (
    <div className="w-full h-screen flex flex-col overflow-hidden">
      <div className="border-b border-border px-5 pt-5">
        <Header />
      </div>
      <div className="flex-1 h-full overflow-y-auto px-10">
        <Content message={message} />
      </div>
      <div className="pb-5 px-7">
        <Input
          onSubmit={(value) => {
            setMessage([
              ...message,
              {
                id: (message.length + 1).toString(),
                role: 'user',
                context: value,
                time: new Date().toISOString()
              }
            ])
          }}
        />
      </div>
    </div>
  )
}
