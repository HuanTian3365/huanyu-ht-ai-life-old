import 'dotenv/config'
import { say } from '.'

/**
 * 控制台调试入口：pnpm test:core
 * 走 Node 原生类型剥离直接执行，不经过 electron-vite / Electron。
 */
async function main(): Promise<void> {
  const res = say('hello world')
  for await (const chunk of res) {
    console.log(chunk)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
