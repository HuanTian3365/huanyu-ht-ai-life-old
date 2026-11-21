import { readFile } from 'node:fs/promises'
import { isAbsolute, resolve } from 'node:path'
import { tool } from '@langchain/core/tools'
import { z } from 'zod'

/**
 * Agent 能调用的工具。
 *
 * 这一层必须是纯 Node：core 不依赖 Electron，工具也一样。
 * 工具**出错不抛异常**，把原因当文本返回给模型——抛出去会让整轮对话断掉，
 * 而模型其实有办法自己纠正（换个路径、换个参数）。
 */

/** read_file 一次最多返回这么多字符，避免把整个大文件灌进上下文 */
const MAX_READ_CHARS = 20000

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

/** 读文件 */
export const readFileTool = tool(
  async ({ path, maxChars }): Promise<string> => {
    // 相对路径按项目根目录（进程工作目录）解析
    const target = isAbsolute(path) ? path : resolve(process.cwd(), path)
    try {
      const text = await readFile(target, 'utf8')
      const limit = maxChars ?? MAX_READ_CHARS
      if (text.length <= limit) return text
      return `${text.slice(0, limit)}\n\n……（已截断：全文 ${text.length} 字符，这里只给了前 ${limit} 个）`
    } catch (err) {
      return `读取失败：${err instanceof Error ? err.message : String(err)}`
    }
  },
  {
    name: 'read_file',
    description:
      '读取一个文本文件并返回内容。相对路径按项目根目录解析；超大文件会被截断。文件不存在或读不到时会把原因作为内容返回。',
    schema: z.object({
      path: z.string().describe('文件路径，绝对路径或相对项目根目录的路径'),
      maxChars: z
        .number()
        .int()
        .positive()
        .optional()
        .describe('最多返回多少个字符，默认 20000')
    })
  }
)

/** 交给模型和图使用的工具清单 */
export const tools = [getCurrentTimeTool, readFileTool]
