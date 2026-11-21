import { tool } from '@langchain/core/tools'
import { z } from 'zod'
import { editTool, globTool, grepTool, readTool, writeTool } from './file'
import { pwshTool } from './shell'

/**
 * Agent 能调用的工具。
 *
 * 这一层必须是纯 Node：core 不依赖 Electron，工具也一样。
 * 工具**出错不抛异常**，把原因当文本返回给模型——抛出去会让整轮对话断掉，
 * 而模型其实有办法自己纠正（换个路径、换个参数）。
 */

/** 取当前时间 */
export const getCurrentTimeTool = tool(
  async (): Promise<string> => new Date().toISOString(),
  {
    name: 'get_current_time',
    description:
      '取当前本地时间（ISO 8601 字符串）。需要知道现在几点、今天几号时用它，不要凭记忆猜。',
    schema: z.object({})
  }
)

/** 交给模型和图使用的工具清单 */
export const tools = [
  getCurrentTimeTool,
  readTool,
  writeTool,
  editTool,
  globTool,
  grepTool,
  pwshTool
]
