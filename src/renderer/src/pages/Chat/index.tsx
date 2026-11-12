import Content from './components/Content'
import Header from './components/Header'
import Input from './components/Input'

export default function ChatIndex(): React.JSX.Element {
  return (
    <div className="w-full h-full flex flex-col">
      <Header />
      <Content />
      <Input />
    </div>
  )
}
