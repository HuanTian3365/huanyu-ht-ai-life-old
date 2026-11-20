/**
 * 重复调用提醒（照搬 DSH 的 dsh-repeat-tool-reminder 语义）。
 *
 * - 检测「完全相同的调用」：同工具 + 同参数，忽略属性顺序
 * - 连续第 3 / 5 / 8 次时返回提醒文本，其余返回 null
 * - 只提醒、不阻止：轮询等待这类合法重复不能被硬拦
 * - 「新用户消息清零」由调用方实现：每次 sendMessage 新建一个 guard 即可
 *
 * TODO(优化): DSH 还有 include / exclude 名单（例如永不跟踪 todo_write），
 * 等工具多起来再加。
 */

const THRESHOLDS = new Set([3, 5, 8])
const ARGS_PREVIEW_CHARS = 500

/** 稳定序列化：键排序后再 stringify，忽略属性顺序差异 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'undefined'
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const record = value as Record<string, unknown>
  const keys = Object.keys(record).sort()
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`
}

export interface RepeatGuard {
  /** 记录一次调用；命中阈值返回提醒文本，否则 null */
  record(name: string, args: unknown): string | null
}

export function createRepeatGuard(): RepeatGuard {
  let lastKey: string | null = null
  let streak = 0

  return {
    record(name, args) {
      const key = `${name}|${stableStringify(args)}`
      if (key === lastKey) {
        streak += 1
      } else {
        lastKey = key
        streak = 1
      }
      if (!THRESHOLDS.has(streak)) return null

      if (streak === 3) {
        return `你已经连续 ${streak} 次用完全相同的参数调用 ${name}，确认是否真的需要再试一次。`
      }
      return [
        `你已经连续 ${streak} 次用完全相同的参数调用 ${name}。`,
        `参数：${key.slice(0, ARGS_PREVIEW_CHARS)}`,
        '如果一直在等同一个结果，请换一个思路，或者直接告诉用户现在卡在哪。'
      ].join('\n')
    }
  }
}
