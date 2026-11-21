/**
 * 临时调试打印：把某些字段的值落到 log/debug.txt。
 *
 * 和对话日志（utils/log.ts）不是一回事——这里不管一轮对话，纯粹是想看什么就记什么。
 * 每次调用追加一段，用 20 个等号兜头分隔，方便在文件里认出一段调用的边界。
 */
import { appendFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'

/** 调试目录，相对 cwd（dev 下就是项目根）。打包后 cwd 可能指向安装目录，和 log.ts 是同一个问题 */
const LOG_DIR = 'log'
const LOG_FILE = join(LOG_DIR, 'debug.txt')

/** 每次调用的分隔线 */
const SEPARATOR = '='.repeat(20)

/** 参数之间的分隔：参数位置 + 5 个等号 */
const ITEM_SEPARATOR = '='.repeat(5)

/**
 * 把内容全量追加到 log/debug.txt。
 *
 * 参数不限类型、不限个数；每段前面标上它在参数里的位置（从 0 起），
 * 方便一次传好几个值时看清哪段是哪个。
 * 内部吞掉所有异常：调试代码不能影响主流程。
 */
export async function debugContent(...content: unknown[]): Promise<void> {
  try {
    await mkdir(LOG_DIR, { recursive: true })

    const parts: string[] = [SEPARATOR, `time: ${new Date().toISOString()}`]
    content.forEach((item, index) => {
      parts.push(`${index}${ITEM_SEPARATOR}`)
      parts.push(stringifySafe(item))
    })
    parts.push('')

    await appendFile(LOG_FILE, parts.join('\n') + '\n', 'utf8')
  } catch {
    // 静默：调试输出失败无所谓
  }
}

/** JSON.stringify 遇到循环引用会抛，兜一层 */
function stringifySafe(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? String(value)
  } catch {
    return String(value)
  }
}
