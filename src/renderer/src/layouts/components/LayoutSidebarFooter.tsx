import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter
} from '@renderer/components/ui/sidebar'
import { Settings } from 'lucide-react'
import { NavLink } from 'react-router'

export default function LayoutSidebarFooter(): React.JSX.Element {
  return (
    <SidebarFooter>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton render={<NavLink to="/setting" end />}>
            <Settings />
            <span>设置</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarFooter>
  )
}
