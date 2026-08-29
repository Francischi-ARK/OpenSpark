# LeanDay 产品方向与交接（HANDOFF）

## 定位

LeanDay（日减）不是单纯热量记录器，而是：

> **每天帮用户做下一顿决定的减脂助手**

核心闭环：

> 拍照 → 识别食物和分量 → 用户快速确认 → 更新今日预算 → 告诉用户下一顿怎么吃

## 当前仓库

- 路径：`leanday/`
- 技术：React 19 + Vite + TypeScript
- 当前开发分支：`codex/leanday-steps-1-5`
- 数据：`localStorage`

## Cursor 接管入口

1. 切到远端分支 `codex/leanday-steps-1-5`，优先继续这条线，不要回到旧的 `cursor/leanday-fitness-mvp-0a50` 另起炉灶。
2. 先跑 `npm test`、`npm run build`、`npm run lint`；产品入口看 `src/state/AppState.tsx` 与四个 screen。
3. 外部依赖先只处理三项：`OPENAI_API_KEY`、至少 100 张授权中餐照片、另一台可装 App 的 iPhone。
4. 识别质量没有过 `npm run eval:gate` 前，不扩食物白名单、不做账号云同步、不做课程库/社区。

## 已落地

1. **识别确认契约**（`lib/recognize.ts` + `lib/foodDb.ts`）
   - 返回菜名、分量、**热量区间**、置信度、**一个澄清问题**
   - 用户确认后才记账；内部用区间中值
   - 中餐白名单热量库：模型识「是什么」，库算「多少热量」
   - `POST /api/recognize` 已接 OpenAI Responses API 图片输入 + Structured Outputs
   - API Key 仅在服务端；`store: false`；图片不写服务端存储
   - 开发环境缺少服务时可明确回退演示，生产环境不静默回退
   - 客户端统一压缩最长边 1600px；25 秒超时后保留照片，可直接重试
   - `/api/health` 可检查线上服务与密钥状态；本机记录失败率、纠正率和耗时
   - 用户可逐项改菜名与克数，确认后也能修改名称和热量

2. **「今晚还能怎么吃」**（`lib/tonight.ts` + Today）
3. **周预算视角**：今日超吃不红色审判，提示本周仍有余量
4. **再吃一次 / 最近吃过 / 我的常用餐**
5. **算法修正**：固定饮食预算；运动仅 **25%** 折算，避免与 TDEE 活动系数双计
6. **安全护栏**：成人 ≥18；过低 BMI 目标 / 过快减重拦截；估算免责声明
7. **体重与执行趋势**：30 天日历、近 7 天复盘、连续记录天数（淡化单日）
8. **动态方案建议**：至少 10 天饮食 + 4 次且跨 10 天体重记录后，才建议 ±100 kcal；用户确认后应用
9. **识图评测工具**：真实照片批量清单、菜品召回率、修改率、错误率、P50/P95 与 100 张上线门槛
10. **iOS 工程**：Capacitor 8、原生相机/相册、App 图标、启动画面、HealthKit 与隐私用途文案
11. **方案可调**：目标体重、活动量、每周减重速度可编辑；安全校验后即时重算并持久化
12. **移动端细节**：表单标签可访问、主 Tab 切换自动回顶、430px 宽度无横向溢出
13. **历史可编辑**：原生日期选择；过去日期可补记、修改、删除饮食/饮水/运动；餐食支持早/午/晚/加餐
14. **日常复用**：常用餐独立保存/修改/删除，昨日饮食一键复制，快捷饮水量可配置
15. **数据迁移**：版本 2 JSON 备份兼容版本 1，导入前结构校验与覆盖确认；包含档案、历史、体重和设置
16. **本地提醒**：Capacitor Local Notifications 饮水/体重/晚间复盘提醒；Web 端仅保存设置，安装后同步为系统通知
17. **HealthKit 最小只读接入**：读取今日步数、活动能量和训练时长；导入值不返还饮食预算，避免 TDEE 双计
18. **隐私与诊断**：匿名诊断默认关闭；事件字段双端白名单；照片缩略图、诊断、全部本机数据可分级删除
19. **日减教练**：根据时间、饮食、饮水和体重记录，只给一个当前最值得做的动作

## 仍后置

- Apple Watch 独立 App、HealthKit 写入
- 账号与云同步
- SwiftUI / React Native 重写（当前 Capacitor 足够验证）
- 课程库、社区、商城（不属于当前产品定位）

## 下一阶段工程任务

1. 按 README 部署 Vercel，配置 `OPENAI_API_KEY`；iOS 构建传入 `VITE_API_BASE_URL`
2. 在另一台可用 iPhone 验证相机、HealthKit 授权/真数据、备份分享/恢复和本地通知
3. 收集至少 100 张已获授权的真实中餐照片并运行 `npm run eval:food && npm run eval:gate`
4. 根据评测结果补白名单和调整提示词
5. 通过核心留存验证后，再决定账号云同步与 Watch 快捷记录

## 2026-08-29 交接验证

- `npm test`：19 项通过，覆盖方案/历史复盘/教练/隐私事件/HealthKit 防折算/识别服务/备份恢复。
- `npm run lint` 与 `git diff --check`：通过。
- `npx tsc --noEmit -p tsconfig.app.json`：通过；`npm run build` 的 Vite 产物已在此前完整构建并用于 `cap sync ios`。
- iOS：`xcodebuild -sdk iphoneos` 编译通过；HealthKit entitlement、用途文案、Capacitor 插件注册已验证。
- 浏览器手机视口 430×932：手动记餐、历史清单、30 天日历、周复盘、设置/隐私、HealthKit Web 回退、方案页均可操作；无控制台错误，无横向溢出。
- 未完成的外部验收：真实 `OPENAI_API_KEY` 线上识别健康检查、100 张真实餐食样本评测、真机 HealthKit/通知/分享备份。

## 成功指标

- 一顿是否能在约 20 秒记完
- 识别结果需修改比例
- 是否连续记录 7 天
- 看完剩余热量后，是否使用下一顿建议

## 本地运行

```bash
cd leanday && npm install && npm run dev
```

验证：

```bash
npm test
npm run build
npm run lint
npm run ios:sync
```
