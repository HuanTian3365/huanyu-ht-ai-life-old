import { TabsTrigger, Tabs, TabsList } from '@renderer/components/ui/tabs'

export default function Header(): React.JSX.Element {
  return (
    <Tabs defaultValue="account">
      <TabsList variant="line">
        <TabsTrigger value="account">对话</TabsTrigger>
        <TabsTrigger value="password">其他</TabsTrigger>
      </TabsList>
    </Tabs>
  )
}
