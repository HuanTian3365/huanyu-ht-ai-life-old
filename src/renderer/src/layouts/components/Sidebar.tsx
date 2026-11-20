'use client'
import * as React from 'react'
import { Sidebar as SidebarShell, SidebarRail } from '@renderer/components/ui/sidebar'
import SidebarFooter from './SidebarFooter'
import SidebarHeader from './SidebarHeader'
import SidebarConversationList from './SidebarConversationList'
import { useConversationList } from '@renderer/hooks/useConversationList'

export default function Sidebar(): React.JSX.Element {
  const { sections, isLoading, error, addConversation, addGroup, toggleGroupOpen } =
    useConversationList()
  return (
    <SidebarShell>
      <SidebarHeader onAddConversation={addConversation} isLoading={isLoading} />
      <SidebarConversationList
        sections={sections}
        isLoading={isLoading}
        error={error}
        onAddConversation={addConversation}
        onAddGroup={addGroup}
        onToggleOpen={toggleGroupOpen}
      />
      <SidebarFooter />
      <SidebarRail />
    </SidebarShell>
  )
}
