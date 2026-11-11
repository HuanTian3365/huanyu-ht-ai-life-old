import { Card } from '@renderer/components/ui/card'
import { Outlet } from 'react-router'

export default function RootLayout(): React.JSX.Element {
  return (
    <div className="flex w-full h-full">
      <div className="flex flex-col w-95">侧边栏</div>
      <Card className="w-full bg-zinc-900">
        <Outlet />
      </Card>
    </div>
  )
}
