import assert from 'node:assert/strict'
import test from 'node:test'
import { errorResponse, recognizeImage } from './recognize.mjs'

const imageDataUrl = `data:image/jpeg;base64,${Buffer.from('image').toString('base64')}`

test('rejects requests without a configured API key', async () => {
  await assert.rejects(
    recognizeImage({ imageDataUrl, knownFoods: ['白米饭'] }, {}, async () => null),
    (error) => error.code === 'recognition_not_configured' && error.status === 503,
  )
})

test('sends image input and parses structured output', async () => {
  let requestBody
  const fetchImpl = async (_url, init) => {
    requestBody = JSON.parse(init.body)
    return new Response(
      JSON.stringify({ output_text: JSON.stringify({ items: [{ name: '白米饭', estimatedGrams: 180, confidence: 0.86 }] }) }),
      { status: 200 },
    )
  }

  const result = await recognizeImage(
    { imageDataUrl, knownFoods: ['白米饭'] },
    { OPENAI_API_KEY: 'test-key', OPENAI_VISION_MODEL: 'test-model' },
    fetchImpl,
  )

  assert.equal(requestBody.store, false)
  assert.equal(requestBody.max_output_tokens, 500)
  assert.equal(requestBody.input[1].content[1].type, 'input_image')
  assert.equal(requestBody.text.format.type, 'json_schema')
  assert.deepEqual(result.items, [{ name: '白米饭', estimatedGrams: 180, confidence: 0.86 }])
})

test('normalizes unexpected failures without leaking details', () => {
  assert.deepEqual(errorResponse(new Error('secret')), {
    status: 500,
    body: { error: { code: 'internal_error', message: '服务暂时不可用。' } },
  })
})
