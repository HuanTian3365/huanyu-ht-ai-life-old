import { Outlet, useNavigate } from 'react-router'
import { ThemeProvider } from './components/ThemeProvider'
import { useEffect } from 'react'

export default function App(): React.JSX.Element {
  const navigate = useNavigate()
  useEffect(() => {
    navigate('/chat')
  }, [])
  return (
    <div className="w-screen h-screen overflow-hidden">
      <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
        <Outlet />
      </ThemeProvider>
    </div>
  )
}
