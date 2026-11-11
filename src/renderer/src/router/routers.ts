import RootLayout from '@renderer/layouts/RootLayout'
import App from '@renderer/App'
import { createHashRouter } from 'react-router'

const routers = createHashRouter([
  {
    path: '/',
    Component: App,
    children: [
      {
        index: true,
        Component: RootLayout
      }
    ]
  }
])

export default routers
