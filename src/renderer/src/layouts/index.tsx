import { SidebarInset, SidebarProvider } from '@renderer/components/ui/sidebar'
import LayoutSidebar from './components/LayoutSidebar'
import { Outlet } from 'react-router'

export default function RootLayout(): React.JSX.Element {
  return (
    <SidebarProvider>
      <LayoutSidebar />
      <SidebarInset>
        <div className="w-full h-screen">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
