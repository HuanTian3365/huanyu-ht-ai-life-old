import { Button } from '@renderer/components/ui/button'
import { NavLink } from 'react-router'

export default function SidebarHeader(): React.JSX.Element {
  return (
    <div className="bg-blue-700">
      <NavLink to="/" end>
        <Button>Home</Button>
      </NavLink>
      <NavLink to="/chat" end>
        <Button>chat</Button>
      </NavLink>
      <NavLink to="/setting">
        <Button>setting</Button>
      </NavLink>
    </div>
  )
}
