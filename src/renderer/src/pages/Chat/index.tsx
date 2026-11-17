import { useParams } from 'react-router'
import Content from './components/Content'
import Header from './components/Header'

export default function ChatIndex(): React.JSX.Element {
  const params = useParams()
  return (
    <div className="w-full h-screen flex flex-col overflow-hidden">
      <div className="border-b border-border px-5 pt-5">
        <Header />
        {params.sessionId}
      </div>
      <div className="flex-1 h-full overflow-hidden">
        <Content />
      </div>
    </div>
  )
}
