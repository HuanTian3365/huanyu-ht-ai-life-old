import { readFileTool } from './impl/readFile'
import type { StructuredToolInterface } from '@langchain/core/tools'

/**
 * 挂在工具上的业务元数据。
 * 不塞进 langchain 对象：ToolParams 的 metadata 构造后不可读，extras 会进请求体。
 */
export interface ToolMeta {
  /** 毫秒。不填 = 不限制（照搬 DSH：超时由工具自己声明） */
  timeoutMs?: number
  /** 是否需要审批。V0.3 不用，字段先留位 */
  needsApproval?: boolean
  /** 来源，热插拔用 */
  source?: 'builtin' | 'plugin' | 'mcp'
  /** 停用的工具不进请求体，但仍留在表里 */
  enabled?: boolean
}

/**
 * TODO(优化): 这里用 any 抹掉 schema 泛型差异，后期收窄。
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTool = StructuredToolInterface<any, any, any>

interface RegisteredTool {
  tool: AnyTool
  meta: ToolMeta
}

const registry = new Map<string, RegisteredTool>()

/** 登记。重名直接抛错——静默覆盖会让「按名调用」不可预测 */
export function registerTool(tool: AnyTool, meta: ToolMeta = {}): void {
  if (registry.has(tool.name)) throw new Error(`registerTool: 工具名重复 ${tool.name}`)
  registry.set(tool.name, { tool, meta })
}

/** 移除（热插拔预留） */
export function unregisterTool(name: string): boolean {
  return registry.delete(name)
}

/** 按名取；模型可能虚构工具名，取不到返回 undefined 而不抛错 */
export function getTool(name: string): AnyTool | undefined {
  return registry.get(name)?.tool
}

/** 取某个工具的业务元数据（C3 执行器读超时用它） */
export function getToolMeta(name: string): ToolMeta | undefined {
  return registry.get(name)?.meta
}

/** 全部已登记 */
export function listTools(): AnyTool[] {
  return [...registry.values()].map((entry) => entry.tool)
}

/**
 * 本次请求要发给模型的工具清单。
 * 每次调模型时现取 → 热插拔（新增 / 停用）下一轮自动生效，不用重启。
 */
export function activeTools(): AnyTool[] {
  return [...registry.values()]
    .filter((entry) => entry.meta.enabled !== false)
    .map((entry) => entry.tool)
}

/** 注册内置工具。启动时调一次 */
export function registerBuiltinTools(): void {
  registerTool(readFileTool, { source: 'builtin', timeoutMs: 15_000 })
}

/** 清空，只给测试用 */
export function clearTools(): void {
  registry.clear()
}
