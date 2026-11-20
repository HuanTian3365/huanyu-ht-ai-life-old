import type { ToolCall } from '@langchain/core/messages/tool'
import { ToolInputParsingException } from '@langchain/core/tools'
import { getTool, getToolMeta } from './index'

/** 没声明 timeoutMs 的工具用这个兜底 */
const DEFAULT_TIMEOUT_MS = 30_000

export interface ToolRunResult {
  ok: boolean
  text: string
  /** TOOL_NOT_FOUND / TOOL_TIMEOUT / TOOL_ARGS_INVALID / TOOL_FAILED */
  code?: string
  durationMs: number
}

class ToolTimeoutError extends Error {
  readonly ms: number
  constructor(ms: number) {
    super(`tool call timed out after ${ms}ms`)
    this.ms = ms
  }
}

/** 工具返回值统一转文本：string 直接用，ToolMessage 取 content */
function toText(result: unknown): string {
  if (typeof result === 'string') return result
  if (result !== null && typeof result === 'object' && 'content' in result) {
    const content = (result as { content: unknown }).content
    return typeof content === 'string' ? content : JSON.stringify(content)
  }
  return JSON.stringify(result)
}

/**
 * 执行一个工具调用：跑一次，兜住三类失败（找不到 / 参数不合 schema / 超时）。
 * 落库、串行、循环都在 loop.ts。
 * 超时是协作式的：只能让等待方放弃，工具内部 IO 不一定真停。
 */
export async function executeToolCall(
  call: ToolCall,
  signal?: AbortSignal
): Promise<ToolRunResult> {
  const started = Date.now()
  const tool = getTool(call.name)
  if (tool === undefined) {
    return {
      ok: false,
      text: `Error: 没有名为 ${call.name} 的工具`,
      code: 'TOOL_NOT_FOUND',
      durationMs: Date.now() - started
    }
  }

  const timeoutMs = getToolMeta(call.name)?.timeoutMs ?? DEFAULT_TIMEOUT_MS
  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new ToolTimeoutError(timeoutMs)), timeoutMs)
    })
    const run = tool.invoke(call.args ?? {}, { signal })
    const result = await Promise.race([run, timeout])
    return { ok: true, text: toText(result), durationMs: Date.now() - started }
  } catch (err) {
    const durationMs = Date.now() - started
    if (err instanceof ToolTimeoutError) {
      return { ok: false, text: `Error: ${err.message}`, code: 'TOOL_TIMEOUT', durationMs }
    }
    if (err instanceof ToolInputParsingException) {
      return {
        ok: false,
        text: `Error: 参数不符合 schema：${err.message}`,
        code: 'TOOL_ARGS_INVALID',
        durationMs
      }
    }
    return {
      ok: false,
      text: `Error: ${err instanceof Error ? err.message : String(err)}`,
      code: 'TOOL_FAILED',
      durationMs
    }
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}
