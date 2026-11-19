import * as React from 'react'
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem
} from '@renderer/components/ui/sidebar'
import SidebarSessionGroup from './SidebarSessionGroup'
import type { ScopeSection } from '@renderer/lib/sessionTree'
import SidebarSessionHeader from './SidebarSessionHeader'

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
      {isLoading && <p className="px-3 py-2 text-xs text-muted-foreground">加载中…</p>}
      {error !== null && <p className="px-3 py-2 text-xs text-destructive">{error}</p>}

      {sections.map((section) => (
        <SidebarGroup key={section.scope.id}>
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
