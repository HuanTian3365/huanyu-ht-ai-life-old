import { createAgent, initChatModel } from 'langchain'

const status: 'dev' | 'prd' = 'prd'

const model = await initChatModel(process.env.API_MODEL, {
  modelProvider: 'openai',
  baseUrl: process.env.API_URL,
  apiKey: process.env.API_KEY
})

const agent = createAgent({
  model
})

export async function* say(content: string): AsyncGenerator<string> {
  console.log('say:', content)
  if (status === 'dev') {
    const test =
      'Ciallo～(∠・ω< )⌒★ 好的，我明白了Ciallo 从现在开始，我每说一句话都会在后面加上CialloCiallo 有什么我可以帮你的吗？Ciallo'
    for (const i of test) {
      await new Promise((resolve) => setTimeout(resolve, 10))
      yield i
    }
  } else {
    const stream = await agent.streamEvents(
      { messages: [{ role: 'human', content }] },
      { version: 'v3' }
    )
    for await (const message of stream.messages) {
      for await (const res of message.text) {
        yield res
      }
    }
  }
}
