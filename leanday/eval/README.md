# 食物识别评测

1. 复制 `manifest.example.json` 为 `manifest.json`。
2. 将至少 100 张已获授权的真实餐食照片放入 `eval/photos/`，每类至少 5 张，覆盖不同光线、角度、餐具和剩余分量。
3. 启动 `OPENAI_API_KEY=... npm run dev`。
4. 运行 `npm run eval:food`，然后执行 `npm run eval:gate`。

报告写入 `eval/results/latest.json`，包含菜品召回率、需要人工修改的比例、错误数以及 P50/P95 延迟。

上线门槛：至少 100 张、平均召回率 ≥ 85%、纠正率 ≤ 30%、错误率 ≤ 5%、P50 ≤ 8 秒。评测使用完整食物白名单，避免只把答案候选传给模型导致结果虚高。

线上服务部署后可运行 `LEANDAY_API_BASE_URL=https://你的域名 npm run verify:recognition` 检查服务和密钥配置。

照片和报告默认被 Git 忽略，避免把用户食物照片提交到仓库。
