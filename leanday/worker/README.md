# LeanDay Recognize Worker

薄识图服务端：把模型 API Key 留在服务器，客户端只传照片、拿结构化结果。照片不落盘。

## 部署（一次，约 3 分钟）

```bash
cd leanday/worker
npm create cloudflare@latest -- --existing-script .   # 或直接: npx wrangler deploy
npx wrangler secret put OPENAI_API_KEY                # 粘贴你的模型 Key
npx wrangler deploy
```

部署完成会得到形如 `https://leanday-recognize.<你的子域>.workers.dev` 的地址。

## 接入 App

打开日减 →「我的」→「识图 API」→ **服务端地址** 填入上面的 URL 并保存。  
之后拍照识别走服务端，无需在手机里存 Key。

## 可选配置

| 变量 | 说明 |
|------|------|
| `OPENAI_BASE_URL` | 换 OpenRouter / 国内兼容网关 |
| `MODEL` | 默认 `gpt-4o-mini` |
| `ALLOWED_ORIGIN` | 上线后建议设为 Pages 域名收紧 CORS |

## 接口

`POST /recognize`

```json
{ "imageDataUrl": "data:image/jpeg;base64,...", "foodNames": ["宫保鸡丁", "白米饭"] }
```

返回

```json
{ "items": [{ "name": "宫保鸡丁", "grams": 240, "confidence": 0.82 }], "question": { "prompt": "米饭是半碗还是一碗？", "options": [{ "label": "半碗", "portionScale": 0.5 }] } }
```
