// Small, local-only preflight for the Qwen4 server. A JPEG is optional.
import { readFile, stat } from 'node:fs/promises'

const base = 'http://127.0.0.1:18084/v1'
const model = 'Qwen4-35B-A3B'
const path = process.argv[2]

async function json(endpoint, body) {
  const response = await fetch(base + endpoint, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(body ? 60_000 : 3000)
  })
  if (!response.ok) throw Error(endpoint + ' HTTP ' + response.status)
  return response.json()
}

async function probe() {
  const available = (await json('/models')).data.some(item => item.id === model)
  if (!available) throw Error('Expected ' + model + ' on ' + base)
  const content = []
  if (path) {
    if ((await stat(path)).size > 1_500_000) throw Error('Please use a JPEG up to 1.5 MB')
    const image = await readFile(path)
    if (image[0] !== 255 || image[1] !== 216 || image[2] !== 255) throw Error('Expected JPEG')
    content.push({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + image.toString('base64') } })
  }
  const prompt = path
    ? '观察图片，用中文简短描述至多五件物体的颜色和位置。只返回 JSON 对象 {"objects":["物体名称、颜色、位置"]}。'
    : '桌面左侧是绿色书本，右侧是紫色书本，中间一支铅笔。只返回 JSON 对象 {"objects":["物体名称、颜色、位置"]}，每件物体一个字符串。'
  content.push({ type: 'text', text: prompt })
  const start = performance.now()
  const result = await json('/chat/completions', {
    model, messages: [{ role: 'user', content }], temperature: 0,
    chat_template_kwargs: { reasoning_effort: 'off' },
    max_tokens: 220, response_format: { type: 'json_object' }
  })
  const seconds = (performance.now() - start) / 1000
  const choice = result.choices[0]
  if (choice.finish_reason !== 'stop') throw Error('Generation ended with ' + choice.finish_reason)
  const { objects } = JSON.parse(choice.message.content)
  if (!Array.isArray(objects) || !objects.length || !objects.every(x => typeof x === 'string')) {
    throw Error('Expected a nonempty objects array')
  }
  console.log(JSON.stringify({ model, image: !!path, seconds, usage: result.usage, objects }, null, 2))
}

probe().catch(error => {
  console.error(error.cause?.message || error.message)
  process.exitCode = 1
})
