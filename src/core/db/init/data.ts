// 初始化数据

/** 默认归属 */
export const DEFAULT_SCOPE: ReadonlyArray<readonly [id: string, label: string, sortIndex: number]> =
  [
    ['workspace', '工作区', 1],
    ['ciallo', 'Ciallo', 2]
  ]

/**
 * 默认落在哪个归属下：新建工作区、以及未分组对话，都挂在它下面。
 * 取 sortIndex 最小的那个——不要在实现里写死字符串，改了 DEFAULT_SCOPE 就会对不上。
 */
export const DEFAULT_SCOPE_ID: string = DEFAULT_SCOPE[0]?.[0] ?? 'workspace'
