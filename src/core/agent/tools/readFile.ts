import { readFile } from 'node:fs/promises'
import { tool } from '@langchain/core/tools'
import { z } from 'zod'

export const readFileTool = tool(
  // zod 推导出 path: string，不用手写断言
  async ({ path }) => await readFile(path, 'utf8'),
  {
    name: 'readFile',
    description: '读取工作区内某个文件的全文。需要查看代码、配置或文档内容时使用。',
    schema: z.object({
      path: z.string().describe('相对工作区根的路径')
    })
    // 注意：不传 metadata —— 超时/来源 走 registerTool 的第二个参数
  }
)
