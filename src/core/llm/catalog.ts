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
  },
  {
    id: 'glm-5.3-flash',
    provider: 'newapi',
    label: 'GLM 5.3 Flash',
    // TODO(待确认): provider 的 /models 不返回窗口大小，先按 128K 保守估。
    // 保守 = 低估窗口 = 压缩提前触发，浪费一点 token 但不会炸。
    contextWindow: 128_000,
    maxOutputTokens: 8_000,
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

/** 按模型 id 找 spec；找不到返回 undefined（env 里的名字可能带前缀，所以做包含匹配） */
export function findModelSpec(modelId: string | undefined): ModelSpec | undefined {
  if (modelId === undefined || modelId === '') return undefined
  return (
    MODELS.find((spec) => spec.id === modelId) ??
    MODELS.find((spec) => modelId.includes(spec.id)) ??
    MODELS.find((spec) => spec.isDefault === true)
  )
}

/**
 * 压缩触发阈值：min(W × 0.8, W − O − headroom)。
 * 两个上限取小的那个——0.8 防止太晚，W−O−headroom 防止输出被截断。
 */
export function compactionTriggerTokens(spec: ModelSpec): number {
  return Math.min(
    Math.floor(spec.contextWindow * THRESHOLD_RATIO),
    spec.contextWindow - spec.maxOutputTokens - HEADROOM_TOKENS
  )
}

/** 压缩后要保留的最近预算：窗口的 16%（DSH 的取值） */
export function compactionKeepTokens(spec: ModelSpec): number {
  return Math.floor(spec.contextWindow * 0.16)
}
