export interface ModelSpec {
  id: string // 'deepseek-flash'
  provider: string // 'deepseek-official'
  label: string // 下拉框显示名
  contextWindow: number // W
  maxOutputTokens: number // O
  reasoningEfforts?: string[]
  supportsImage?: boolean
  isDefault?: boolean
}

/** 压缩阈值的额外安全余量 */
export const HEADROOM_TOKENS = 65_536
/** 压缩触发的窗口占比 */
export const THRESHOLD_RATIO = 0.8

export const MODELS: readonly ModelSpec[] = [
  {
    id: 'deepseek-flash',
    provider: 'deepseek-official',
    label: 'DeepSeek Flash',
    contextWindow: 1_048_576,
    maxOutputTokens: 256_000,
    reasoningEfforts: ['off', 'low', 'high', 'max'],
    isDefault: true
  }
]

/** 校验 W > O + B。不满足时调用方应在加载期就失败，而不是运行到 overflow */
export function assertModelSpec(spec: ModelSpec): void {
  const min = spec.maxOutputTokens + HEADROOM_TOKENS
  if (spec.contextWindow <= min) {
    throw new Error(
      `模型 ${spec.id} 上下文窗口 ${spec.contextWindow} 必须大于 maxOutputTokens(${spec.maxOutputTokens}) + headroom(${HEADROOM_TOKENS}) = ${min}`
    )
  }
}

// 常量表在模块加载时就校验，非法配置直接崩，不留到运行时
MODELS.forEach(assertModelSpec)
