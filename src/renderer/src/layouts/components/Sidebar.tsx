'use client'
import * as React from 'react'
import { Sidebar as SidebarShell, SidebarRail } from '@renderer/components/ui/sidebar'
import SidebarFooter from './SidebarFooter'
import SidebarHeader from './SidebarHeader'
import SidebarSession from './SidebarSession'
import { useSessionList } from '@renderer/hooks/useSessionList'

export default function Sidebar(): React.JSX.Element {
  const { sections, isLoading, error, addConversation, addWorkspace, toggleWorkspaceOpen } =
    useSessionList()
  return (
    <SidebarShell>
      <SidebarHeader onAddConversation={addConversation} isLoading={isLoading} />
      <SidebarSession
        sections={sections}
        isLoading={isLoading}
        error={error}
        onAddConversation={addConversation}
        onAddWorkspace={addWorkspace}
        onToggleOpen={toggleWorkspaceOpen}
      />
      <SidebarFooter />
      <SidebarRail />
    </SidebarShell>
  )
}
