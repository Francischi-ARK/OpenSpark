# 日减 LeanDay

个人减脂助手 MVP（OpenSpark）。

定位：**拍一拍 → 确认分量 → 更新预算 → 告诉你下一顿怎么吃**（不是纯热量账本）。

## 已实现

- 档案引导 + 安全护栏（成人 / 目标体重 / 减重速度）
- 固定饮食预算 + 周预算视角；运动仅部分折算
- 真实多模态识别服务：图片输入 + 严格 JSON Schema；API Key 仅在服务端
- 照片最长边压缩到 1600px；25 秒超时、原图重试、服务健康检查
- 拍照确认流：热量区间、一个澄清问题、逐项改菜名/克数、确认后修改
- 22 项常见中餐白名单热量库、`再吃一次`、常用餐、今晚怎么吃
- 饮水、体重记录；30 天日历、近 7 天复盘与连续记录天数
- 点击历史日期即可补记、修改或删除当天饮食、饮水与运动；支持餐次分类
- 周复盘 + 体重/饮食证据充分后才出现的 ±100 kcal 动态方案建议（需手动确认）
- 上下文日减教练：按时间与缺失记录给出当天唯一下一步
- 常用餐保存/修改/删除、昨日饮食复制、自定义快捷饮水量
- 版本化 JSON 数据备份与恢复，换手机前可导出全部本机数据
- iOS 饮水、体重、晚间复盘本地提醒；Web 端可预先保存提醒设置
- 目标体重、活动量、减重速度可随时调整，安全校验后即时重算方案
- 离线状态提示；手动记录仍保存在本机，主 Tab 切换自动回顶
- Capacitor iOS 工程、原生相机/相册、应用图标与启动画面
- HealthKit 最小只读接入：步数、活动能量、训练时长；导入能量不返还饮食预算
- 隐私控制：匿名诊断默认关闭、缩略图/诊断/全部数据分级删除
- 匿名事件与崩溃信号仅允许白名单字段，服务端再次过滤
- 批量真实照片评测与上线门槛（100 张、召回/纠正/错误/延迟）

详见 [HANDOFF.md](./HANDOFF.md) 和 [PRIVACY.md](./PRIVACY.md)。

## 开发

```bash
cd leanday
npm install
npm test
npm run dev
```

```bash
npm run build
```

## 配置真实识别

```bash
cp .env.example .env
# 在 .env 中填写仅服务端使用的 OPENAI_API_KEY
npm run dev
```

浏览器开发环境在真实服务未配置时会明确显示“演示识别”。生产环境不会静默回退。

## 部署识别服务（Vercel）

1. 在 Vercel 导入 OpenSpark 仓库，将 **Root Directory** 设为 `leanday`。
2. 添加服务端环境变量 `OPENAI_API_KEY`；可选添加 `OPENAI_VISION_MODEL`。
3. 部署后访问 `https://你的域名/api/health`，应返回 `recognitionConfigured: true`。
4. 若 Web 与 API 分域部署，把 Web 域名加入 `LEANDAY_ALLOWED_ORIGINS`（逗号分隔）。

仓库中的 `vercel.json` 已声明 Vite 构建目录和 30 秒函数上限。密钥不能写入 `VITE_*` 变量。

## iOS

```bash
# 安装到真机前，将 VITE_API_BASE_URL 指向已部署服务的域名（不要带 /api）
VITE_API_BASE_URL=https://你的域名 npm run ios:sync
npm run ios:open
```

iOS 工程位于 `ios/`。相机、相册、HealthKit 用途说明和 HealthKit entitlement 已配置；TestFlight 仍需要完整 Xcode、Apple Developer Team 和签名证书。

「我的」页面会显示识别服务状态和仅保存在本机的照片次数、失败数、纠正率与中位耗时；指标不含照片或菜名。匿名诊断发送默认关闭。
档案、方案和历史仅保存在本机；当前没有账号或自动跨设备同步。换手机前请在「我的 → 数据备份」导出文件，新手机安装后再从文件恢复。

## 真实照片评测

见 [eval/README.md](./eval/README.md)。照片和结果默认不提交到 Git。
