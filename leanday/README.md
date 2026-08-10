# 日减 LeanDay

个人减脂助手 MVP（OpenSpark）。

定位：**拍一拍 → 确认分量 → 更新预算 → 告诉你下一顿怎么吃**（不是纯热量账本）。

## 已实现（含 M1）

- 档案引导 + 安全护栏
- 固定饮食预算 + 周预算；自愿「把这周走稳」（禁止自动次日大砍）
- 拍照确认流：热量区间 + 一问；可选本机 Vision API Key（OpenAI 兼容）
- Open Food Facts **条码**查询
- 中餐白名单 90+ 道、`再吃一次`、今晚怎么吃
- PWA（可添加到主屏幕）+ GitHub Pages 工作流

- 产品评审：[PRD.md](./PRD.md)
- 工程交接：[HANDOFF.md](./HANDOFF.md)

## 开发

```bash
cd leanday
npm install
npm run dev
```

手机预览（Pages，需仓库启用 GitHub Pages → GitHub Actions）：

`https://francischi-ark.github.io/OpenSpark/`

```bash
npm run build:pages
```