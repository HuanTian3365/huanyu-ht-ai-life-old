import { createHashRouter } from 'react-router'
import App from '@renderer/App'
import RootLayout from '@renderer/layouts'
import SettingPage from '@renderer/pages/SettingPage'
import WelcomePage from '@renderer/pages/WelcomePage'
import ChatIndex from '@renderer/pages/Chat'

const routers = createHashRouter([
  {
    path: '/',
    element: <App />,
    children: [
      {
        Component: RootLayout,
        children: [
          { index: true, element: <WelcomePage /> },
          { path: 'chat', element: <ChatIndex /> },
          { path: 'setting', element: <SettingPage /> }
        ]
      }
    ]
  }
])

export default routers
