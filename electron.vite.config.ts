import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * node 侧（main / preload / core）共用的别名。
 * 改这里必须同步改 tsconfig.node.json 的 paths，否则会出现
 * 「能跑但类型报错」或反之。
 */
const nodeAlias = {
  '@core': resolve('src/core'),
  '@shared': resolve('src/shared')
}

export default defineConfig({
  main: {
    // 展开而不是直接引用 nodeAlias，避免两个构建共享同一个对象引用
    resolve: { alias: { ...nodeAlias } }
  },
  preload: {
    resolve: { alias: { ...nodeAlias } }
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src'),
        '@shared': resolve('src/shared')
      }
    },
    plugins: [react(), tailwindcss()]
  }
})
