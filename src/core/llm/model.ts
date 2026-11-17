import { initChatModel } from 'langchain'
import type { BaseChatModel } from '@langchain/core/language_models/chat_models'

let model: BaseChatModel | null = null

export async function getModel(): Promise<BaseChatModel> {
  if (model !== null) return model

  const apiKey = process.env.API_KEY
  const baseUrl = process.env.API_URL
  const modelId = process.env.API_MODEL

  if (!apiKey) throw new Error('缺少 API_KEY：请在项目根目录 .env 中配置')
  if (!baseUrl) throw new Error('缺少 API_URL：请在项目根目录 .env 中配置')
  if (!modelId) throw new Error('缺少 API_MODEL：请在项目根目录 .env 中配置')

  model = await initChatModel(modelId, {
    modelProvider: 'openai',
    baseUrl,
    apiKey
  })
  return model
}
