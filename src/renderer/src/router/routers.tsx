import { createHashRouter } from 'react-router'
import App from '@renderer/App'
import RootLayout from '@renderer/layouts/RootLayout'
import ChatPage from '@renderer/pages/ChatPage'
import SettingPage from '@renderer/pages/SettingPage'
import WelcomePage from '@renderer/pages/WelcomePage'

const routers = createHashRouter([
  {
    path: '/',
    element: <App />,
    children: [
      {
        Component: RootLayout,
        children: [
          { index: true, element: <WelcomePage /> },
          { path: 'chat', element: <ChatPage /> },
          { path: 'setting', element: <SettingPage /> }
        ]
      }
    ]
  }
])

export default routers
