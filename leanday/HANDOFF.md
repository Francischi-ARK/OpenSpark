# LeanDay 产品方向与交接（HANDOFF）

## 定位

LeanDay（日减）不是单纯热量记录器，而是：

> **带旅途叙事的减脂教练：拍一拍决定下一顿，走一走推进下一站，Buddy 陪你把习惯养住。**

完整产品定义与评审表见 **[PRD.md](./PRD.md)（v0.3）**。

核心闭环：

> 拍照/条码 → 识别与确认 → 更新预算 → 告诉你下一顿怎么吃 →（增强）行程推进与 Buddy 周期反馈

## 当前仓库

- 路径：`leanday/`
- 技术：React 19 + Vite + TypeScript
- 分支：`cursor/leanday-fitness-mvp-0a50`
- 数据：`localStorage`

## 已落地（相对初版 MVP 的升级）

1. **识别确认契约**（`lib/recognize.ts` + `lib/foodDb.ts`）
   - 返回菜名、分量、**热量区间**、置信度、**一个澄清问题**
   - 用户确认后才记账；内部用区间中值
   - 中餐白名单热量库：模型识「是什么」，库算「多少热量」
   - 仍为本地结构化 mock，接口形状已按真实服务端设计

2. **「今晚还能怎么吃」**（`lib/tonight.ts` + Today）
3. **周预算视角**：今日超吃不红色审判，提示本周仍有余量
4. **再吃一次 / 最近吃过**
5. **算法修正**：固定饮食预算；运动仅 **25%** 折算，避免与 TDEE 活动系数双计
6. **安全护栏**：成人 ≥18；过低 BMI 目标 / 过快减重拦截；估算免责声明
7. **体重 7 日趋势**（淡化单日）

## 明确后置

- 完整 HealthKit / Apple Watch（先验证识图闭环）
- 账号与云同步
- 重写 SwiftUI / RN（保留 Web，后续 Capacitor 包装）

## M1 已落地（代码）

1. 可选本机 Vision API Key（OpenAI 兼容）→ `RecognitionDraft`
2. Open Food Facts 条码
3. 中餐库扩容；确认流 / 下一顿 / 周均衡（自愿走稳）
4. PWA + `.github/workflows/deploy-leanday.yml` → GitHub Pages

## 下一阶段（M2）

1. 薄服务端托管 Key（替代本机粘贴 Key）
2. 12 站行程 + HealthKit 步数
3. Buddy 轻反馈 + 7 日周期奖励
4. Capacitor / TestFlight

## 成功指标

- 一顿是否能在约 20 秒记完
- 识别结果需修改比例
- 是否连续记录 7 天
- 看完剩余热量后，是否使用下一顿建议

## 本地运行

```bash
cd leanday && npm install && npm run dev
```
