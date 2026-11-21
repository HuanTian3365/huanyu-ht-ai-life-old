import { app, shell, BrowserWindow, ipcMain, screen } from 'electron'
import path, { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import mount from './mount'
import 'dotenv/config'
import {
  bindCoreDatabase,
  closeCheckpointStore,
  openCheckpointStore,
  registerBuiltinTools
} from '../core'
import { closeDatabase, getDatabase, getRepository, openDatabase } from './database'

function createWindow(): void {
  const displays = screen.getAllDisplays()
  const target = displays[0] ?? screen.getPrimaryDisplay()

  const x = target.bounds.x + 0
  const y = target.bounds.y + 1200
  const mainWindow = new BrowserWindow({
    width: 1080,
    height: 610,
    icon: path.join(__dirname, '../../resources/icon.png'),
    x,
    y,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: false
    }
  })

  // 页面首帧准备好之后再显示窗口，避免白屏闪烁。
  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
    if (is.dev) mainWindow.webContents.openDevTools()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('com.electron')
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })
  // 初始化数据库：业务表和 LangGraph 的 checkpoint 表共用同一个文件、同一个连接
  // TODO: 后期优化文件路径
  await openDatabase(join(app.getAppPath(), 'data', 'workSpace.db'))
  // core 不碰连接：只把「改对话标题」这一件事绑给它
  bindCoreDatabase(getRepository())
  // 会话状态：对话消息的唯一权威存储，连到上面那个库
  openCheckpointStore(getDatabase())

  // 注册内置工具
  registerBuiltinTools()
  // 通过注册中心给ipc添加事件
  mount(ipcMain)
  // 创建窗口
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// 所有窗口关闭时退出应用
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// 退出事件
app.on('will-quit', () => {
  // 关闭数据库
  closeDatabase()
  closeCheckpointStore()
})
