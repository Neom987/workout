# 动序

个人健身静态 PWA。按器械和部位生成训练，也可以从动作库自选。训练草稿、组数和历史保存在当前浏览器的 IndexedDB。应用无需账号、数据库服务或常驻后端。

## 本机运行

需要 Node.js 24 和 npm。

```bash
npm ci
npm run build
npm run preview
```

打开终端显示的 localhost 地址。调试源码可用 `npm run dev`。Service Worker 只在生产构建中启用，离线测试请使用 localhost 或 HTTPS。

## 部署

- **GitHub Pages**：将源码放进目标仓库的 `main` 分支，在 Settings → Pages 中将 Source 设为 GitHub Actions。初次启用后，可在 Actions 手动运行 `Deploy workout notebook`。工作流之后随 `main` 分支推送构建和发布。Vite 使用相对路径，适配项目子路径。
- **Cloudflare Pages**：Git 集成使用 `npm run build` 和输出目录 `dist`，Node.js 版本设为 24。已构建的部署包可以解压后作为静态文件目录上传。
- **本机或自有静态站点**：让 HTTP 服务器以部署包解压后的目录为根目录。打开文件系统里的 `index.html` 无法启用 PWA。

## 离线训练

第一次联网打开页面后，进入「动作库」，选择「下载离线视频」并等到 57 个视频保存完毕。可将页面添加到手机主屏幕。浏览器清除站点数据时，会同时移除本机记录和离线视频。切换设备或域名后，原有数据不会自动迁移。

「我现在有疼痛或不适」会在当前页面会话暂停训练建议。腰痛信息参考 [NHS Back pain](https://www.nhs.uk/conditions/back-pain/)。

## 教练

「计划解读」根据当前动作和已完成组数计算。它可离线运行。

「浏览器 AI 教练」用 WebLLM 在本机运行 Qwen2.5-0.5B-Instruct。点击后才加载推理库和模型。首次使用需要在线下载模型、浏览器支持 WebGPU，并有足够的内存和站点存储空间。AI 入口围绕计划安排和进度，采用固定问题。模型输出仅供查看，训练动作和组数由使用者确认和记录。无需 API Key。

## 上游和素材

- [Workout.cool](https://github.com/Snouzy/workout-cool) 提供训练向导、器械卡片和训练动作列表的 UI 与流程参考。当前版本移植了上游的正反面肌肉图和六张器械图，并按 MIT 许可保留版权与许可文本，见 `public/workout-cool/LICENSE.txt`。审查版本 `d52f9f62d2a5fcbb78d67a95dc8763f9a34dbf9e` 使用 Next.js 服务端、Prisma/PostgreSQL、认证和支付等依赖。本项目使用 React、Vite 和 IndexedDB 运行静态训练流程，继续使用本地动作数据及视频。
- 57 个 MP4 和动作数据来自 [Workout Free Videos](https://github.com/namnq/workout-free-videos/tree/0e1efb1e514794582ff3d55122826f0aacc2c1d7)，该项目将视频、数据和代码按 CC0 1.0 公开。动作名称补充了中文，动作提示保留英文。视频字节与上游相同，授权和校验文件位于 `public/media/`。可在 `public` 目录执行 `sha256sum -c media/SHA256SUMS`。
- AI 运行库来自 [WebLLM](https://github.com/mlc-ai/web-llm)，模型来自 [MLC 版 Qwen2.5](https://huggingface.co/mlc-ai/Qwen2.5-0.5B-Instruct-q4f32_1-MLC)。

### 导入 Workout.cool 动作目录

在「动作库」打开「导入 Workout.cool 动作库」，选择自己有权使用的 UTF-8 CSV。导入读取上游的动作与属性列，同一动作的多行属性按 `id` 合并。再次导入同一个编号会更新本机条目。导入内容仅存于当前浏览器，已有训练和收藏可继续使用。

开源仓库只公开了示例 CSV。导入的外部示范链接需要联网打开。内置的 57 个动作视频仍可单独下载离线。

## V2.3 统一动作目录

发布前由 `scripts/sync-workout-cool.mjs`、`scripts/build-reference-images.mjs` 和 `scripts/build-catalog.mjs` 生成 `public/workout-cool/catalog.json`。所有页面使用统一动作 ID 和同一 `reference` 字段（URL、来源、类型、可选第二张）。IndexedDB V5 `exerciseCatalog` 缓存该目录，保留历史记录和原始自定义导入。视频封面由源站 CDN 加载，不重新分发。`catalog-audit.json` 检查全目录引用完整性；CI 单独探测远端 URL，报告失效与无法验证的链接。封面并不等同于人工审核的动作姿势图。
