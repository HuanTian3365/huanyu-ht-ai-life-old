import SidebarFooter from './SidebarFooter'
import SidebarHeader from './SidebarHeader'
import SidebarSession from './SidebarSession'

export default function Sidebar(): React.JSX.Element {
  return (
    <div className="h-full bg-amber-900 flex flex-col gap-2">
      <SidebarHeader />
      <SidebarSession />
      <SidebarFooter />
    </div>
  )
}
