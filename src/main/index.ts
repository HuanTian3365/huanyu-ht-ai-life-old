import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
// 注意结尾的 `?asset`：这是 electron-vite 的约定后缀。
// 它会让构建器把 resources/icon.png 复制进产物目录，并返回运行时真实可用的路径。
// 如果直接 `import icon from '../../resources/icon.png'`，开发能跑、打包后就找不到图。
import icon from '../../resources/icon.png?asset'
import { IPC } from '../shared/ipc'
import { runTurn } from '../core/turn'
import { getRuntime } from './runtime'

function createWindow(): void {
  // 创建一个 Chromium 窗口。窗口本身归主进程管理，里面的页面才是渲染进程。
  const mainWindow = new BrowserWindow({
    width: 1080,
    height: 610,
    // 先不显示窗口，等页面首帧渲染完成（ready-to-show）再显示，
    // 否则用户会先看到一块白屏、再看到界面，像闪了一下。
    show: false,
    // 自动隐藏 Windows/Linux 的默认菜单栏（按一下 Alt 可以临时叫出来）。
    autoHideMenuBar: true,
    // 只有 Linux 需要在这里显式指定窗口图标：
    // Windows 用打包时写进 exe 的图标，macOS 用 build/icon.icns，都不走这里。
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      // 预加载脚本的绝对路径。
      // __dirname 在开发时指向 out/main，打包后指向 asar 包内部，
      // 所以靠相对路径拼出来，而不是写死一个目录。
      preload: join(__dirname, '../preload/index.js'),
      // 关闭渲染进程沙箱。模板为了让 preload 能自由用 Node 而关掉它。
      // 开启沙箱后，preload 里只能使用受限的一部分 API。
      // ⚠️ 本项目将来要接文件、子进程、外部账号，属于「权限敏感」应用，
      //    建议改回 sandbox: true，并把能力全部收进 preload 白名单
      //    （对应 docs 里「权限默认拒绝，从第一天做起」）。
      sandbox: false
    }
  })

  // 页面首帧准备好之后再显示窗口，避免白屏闪烁。
  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  // 拦截页面里所有 window.open / target="_blank" 的请求：
  // 不新建 Electron 窗口，而是交给系统默认浏览器打开。
  // 返回 { action: 'deny' } 表示「拒绝创建新窗口」。
  // 不拦的话，外链会在应用窗口里打开，等于把整个应用暴露给那个网站。
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // 开发模式下，electron-vite 会启动一个 Vite dev server（就是平时 React 用的那个），
  // 并通过环境变量 ELECTRON_RENDERER_URL 告诉主进程它的地址；这里走 loadURL，
  // 所以渲染层能享受 HMR：改代码、页面不刷新就更新。
  // 生产构建时没有这个变量，改为加载打包好的本地静态 index.html。
  // 这一行就是「开发/生产」两种运行形态的分界点。
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// app.whenReady() 的回调会在 Electron 初始化完成、可以创建窗口时触发。
// 注意：大量 API（创建 BrowserWindow、读写剪贴板、取 app.getPath 等）
// 只能在它 resolve 之后使用，提前调用会报错或拿到 undefined。
app.whenReady().then(() => {
  // 设置 Windows 的 AppUserModelID。
  // 它决定任务栏的图标分组、系统通知归属于哪个应用等；
  // 通常与 electron-builder.yml 里的 appId 保持一致。
  electronApp.setAppUserModelId('com.electron')

  // 为每个新建的窗口挂上默认快捷键行为（来自 @electron-toolkit/utils）：
  // 开发环境按 F12 开关 DevTools；生产环境忽略 Ctrl/Cmd+R 刷新。
  // 后者对「长期运行的角色」很重要——刷新会清空界面状态。
  // 监听的是 browser-window-created 事件，所以之后新建的窗口也会自动生效。
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // 一条 IPC 示例：渲染层调用 window.electron.ipcRenderer.send('ping') 时触发，
  // 然后在启动 pnpm dev 的那个终端里打印 pong。
  // 记住两种 IPC 的分工：
  //   send + on       → 单向通知，没有返回值
  //   invoke + handle → 请求/响应，能 await 到结果
  ipcMain.on('ping', () => console.log('pong'))
  /** ====================  开始  ==================== */

  ipcMain.handle('say', (_event, text: string) => {
    console.log('[main] 收到:' + text)
    return `我收到了: ${text}`
  })

  /** webContents.id → 该窗口正在进行的回合 */
  const running = new Map<number, AbortController>()

  ipcMain.handle(IPC.chatSend, async (event, text: string) => {
    const wc = event.sender
    const controller = new AbortController()
    running.set(wc.id, controller)

    try {
      const reply = await runTurn(text, getRuntime(), {
        signal: controller.signal,
        onToken: (chunk) => {
          if (!wc.isDestroyed()) wc.send(IPC.chatToken, chunk)
        }
      })
      return { ok: true as const, reply }
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : String(err) }
    } finally {
      running.delete(wc.id)
    }
  })

  // 中止：单向通知即可，不需要返回值
  ipcMain.on(IPC.chatAbort, (event) => {
    running.get(event.sender.id)?.abort()
  })

  ipcMain.handle(IPC.chatHistory, async () => {
    const events = await getRuntime().events.readAll()
    return events.filter((e) => e.kind === 'user_message' || e.kind === 'assistant_message')
  })

  /** ====================  结束  ==================== */
  createWindow()

  app.on('activate', function () {
    // macOS 的约定：点击 Dock 图标时，如果已经没有窗口了，就重新创建一个。
    // 背景是 macOS 上「关掉窗口」并不等于「退出应用」（见文件末尾的 window-all-closed）。
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// 所有窗口都关闭之后：Windows / Linux 直接退出应用；
// macOS 则继续驻留在 Dock（菜单栏仍可用），直到用户按 Cmd+Q 显式退出。
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// 以下原本是「主进程业务代码的入口」。
// ⚠️ 对本项目而言，建议不要再往这个文件里堆业务：
//    Electron 相关的（窗口、生命周期、IPC 注册）留在 src/main/，
//    真正的业务逻辑（事件日志、人格、记忆、Agent Loop）应放到 src/core/，
//    由 main 组装并转发，方便脱离 Electron 单独测试和跑评测。
