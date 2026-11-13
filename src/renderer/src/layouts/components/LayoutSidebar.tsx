'use client'
import * as React from 'react'
import { Sidebar, SidebarRail } from '@renderer/components/ui/sidebar'
import LayoutSidebarFooter from './LayoutSidebarFooter'
import LayoutSidebarHeader from './LayoutSidebarHeader'
import LayoutSidebarSession from './LayoutSidebarSession'

export default function LayoutSidebar(): React.JSX.Element {
  return (
    <Sidebar>
      <LayoutSidebarHeader />
      <LayoutSidebarSession />
      <LayoutSidebarFooter />
      <SidebarRail />
    </Sidebar>
  )
}
