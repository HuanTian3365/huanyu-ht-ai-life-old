import { Outlet } from 'react-router'
import Sidebar from './components/Sidebar'
import { Card } from '@renderer/components/ui/card'

export default function RootLayout(): React.JSX.Element {
  return (
    <div className="flex w-full h-full">
      {/* TODO: 最小w-90,最大w-170 */}
      <div className="flex flex-col min-w-65 ">
        <Sidebar />
      </div>
      <Card className="flex-1 h-full bg-zinc-800 px-15 box-border">
        <Outlet />
      </Card>
    </div>
  )
}
