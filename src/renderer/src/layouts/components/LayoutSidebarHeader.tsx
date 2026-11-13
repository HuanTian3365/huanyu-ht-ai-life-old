import {
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem
} from '@renderer/components/ui/sidebar'
import { Command, Plus } from 'lucide-react'
import { NavLink } from 'react-router'

export default function LayoutSidebarHeader(): React.JSX.Element {
  return (
    <SidebarHeader>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" render={<NavLink to="/setting" end />}>
            <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <Command className="size-4" />
            </div>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">幻雨</span>
              <span className="truncate text-xs">一个AI的人生</span>
            </div>
          </SidebarMenuButton>
        </SidebarMenuItem>
        <SidebarMenuItem>
          <SidebarMenuButton render={<NavLink to="/chat" end />}>
            <div className="w-full flex justify-center items-center gap-2">
              <Plus />
              <span className="group-data-[collapsible=icon]:hidden">新的对话</span>
            </div>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarHeader>
  )
}
