import * as React from 'react'
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem
} from '@renderer/components/ui/sidebar'
import SidebarSessionGroup from './SidebarSessionGroup'
import SidebarSessionHeader from './SidebarSessionHeader'
import { CircleX, Loader } from 'lucide-react'
import type { ScopeSection } from '@renderer/hooks/useSessionList'

interface Props {
  sections: ScopeSection[]
  isLoading: boolean
  error: string | null
  onAddConversation: (workspaceId: string | null) => Promise<void>
  onAddWorkspace: () => Promise<void>
  onToggleOpen: (id: string, open: boolean) => Promise<void>
}

export default function SidebarSession({
  sections,
  isLoading,
  error,
  onAddConversation,
  onAddWorkspace,
  onToggleOpen
}: Props): React.JSX.Element {
  return (
    <SidebarContent>
      {/* 加载状态 */}
      {isLoading && (
        <div className="px-2">
          <hr className="border-t border-muted-foreground my-4" />
          <div className="flex flex-row gap-2 items-center">
            <Loader size={12} />
            <p className=" text-xs text-muted-foreground">加载对话中...</p>
          </div>
        </div>
      )}
      {/* 错误信息 */}
      {error !== null && (
        <div className="px-2">
          <hr className="border-t border-muted-foreground my-4" />
          <div className="flex flex-row gap-2 items-center text-destructive">
            <CircleX size={12} />
            <p className=" text-xs text-destructive">加载失败: {error}</p>
          </div>
        </div>
      )}
      {/* 会话列表 */}
      {sections.map((section) => (
        <SidebarGroup className="py-0" key={section.scope.id}>
          <SidebarSessionHeader label={section.scope.label} onAddWorkspace={onAddWorkspace} />
          <SidebarGroupContent>
            <SidebarMenu>
              {section.groups.length === 0 && (
                <SidebarMenuItem>
                  <span className="block px-2 py-1 text-xs text-muted-foreground">暂无工作区</span>
                </SidebarMenuItem>
              )}
              {section.groups.map((group) => (
                <SidebarSessionGroup
                  key={group.key}
                  group={group}
                  onAddConversation={onAddConversation}
                  onToggleOpen={onToggleOpen}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </SidebarContent>
  )
}
