# DaCapo 前端重构（React）· 接入说明

## 技术栈
React 19 + TypeScript + Vite + Tailwind CSS v4 + framer-motion（过渡）+ @dnd-kit（拖拽）+ zustand（状态）+ lucide-react（图标）。

## 接入 Wails 项目
1. 用本项目替换仓库中的 `frontend/` 目录（保留 `frontend/wailsjs/` 也无妨，新代码不依赖它）。
2. `wails.json` 的 `frontend:install = npm install`、`frontend:build = npm run build` 保持不变，构建产物仍在 `frontend/dist`。上游的 `frontend:dev:serverUrl` 固定为 `http://localhost:33204`；使用 `wails dev` 时，把 `frontend:dev:watcher` 改为 `npm run dev -- --port 33204 --strictPort`，让 Vite 使用同一端口。
3. 前端沿用后端接口：
   - HTTP：`http://localhost:48596/api/*`（路由、请求体、`code !== 0` 抛错的规则与原 `api.ts` 一致）
   - WebSocket：`ws://localhost:48596/api/ws`（`state / queue / log / file_change` 与 `update_*` 两路分发，断线 5 秒重连）
   - Wails 绑定：直接调用 `window.go.app.App.GetVersion / SelectDir / SelectFile / OpenFileExplorer`，外链走 `window.runtime.BrowserOpenURL`
4. 检测不到后端时自动进入**演示模式**（内置模拟任务、队列与日志）。运行 `npm run dev`，在浏览器访问 `/?demo` 可强制进入，且不会调用 DaCapo 的真实接口。演示里第一个实例会循环执行，方便观察运行状态；手动停止后不再循环。

## 文件对照
| 原 Vue | 新 React |
| --- | --- |
| `services/api.ts`、`request.ts`、`response.ts` | `src/lib/backend.ts`、`src/lib/types.ts` |
| `stores/global-store.ts` | `src/store/app.ts` |
| `MainPage.vue`（左侧实例栏） | `src/components/Rail.tsx` |
| `InstancePage.vue` | `src/components/InstanceView.tsx` |
| `HomePage.vue`、`TaskItem.vue`、`CardTitle.vue` | `src/components/HomeView.tsx` |
| 「运行」按钮背后的星羽流光 | `src/components/StarTrail.tsx` |
| `LogViewer.vue`、`utils/logHighlighter.ts` | `src/components/LogPanel.tsx`、`src/lib/logHighlight.ts` |
| `GeneralPage` / `UpdatePage` / `CustomPage` / `GroupCard` / `ItemLine` / `DirInput` / `FileInput` | `src/components/ConfigView.tsx` |
| `SettingsPage.vue` | `src/components/settings/*`（按「实例 / 调度 / 通知 / 通用 / 关于」重新组织） |
| `AppUpdateDialog.vue`、`WelcomePage.vue` | `src/components/Overlays.tsx` |
| `i18n/zh-CN`、`i18n/en-US` | `src/lib/i18n.ts`（两种语言放在同一文件，新增文案需同时补齐） |

## 主页面与设置
- 主页面保持原版的四区结构与紧凑比例：左侧实例栏、独立浮起的实例导航卡片、「运行 / 等待 / 终止」三张队列卡片、右侧内嵌终端槽的日志卡片。
- 左侧实例栏与设置的实例列表共用图标：带浅陨石坑的满月表示就绪，残月表示未就绪。右上角四角星随状态闪烁：紫色运行中，蓝色更新中，红色失败；空闲和未就绪无星，开启「减少动态效果」后状态星静止。实例栏底部保留调度器启停与设置按钮。
- 导航卡片随菜单内容自适应高度，「主页」置顶堆叠排列，分组标题加分割线，右侧细竖条指示当前页。
- 「运行」卡片在空闲时收起下方内容，不留多余空白；启停按钮在待开始与运行中保持同一枚立体白底圆钮，待开始时外圈有呼吸微脉冲，运行时点亮渐变光环并从背后漾出星羽流光。
- 下拉选择、开关、数字步进、路径浏览均为统一风格的自定义控件，支持完整键盘操作；设置按「实例 / 调度 / 通知 / 通用 / 关于」分类并支持搜索。
- 快捷键：`Ctrl + ,` 打开设置，`Ctrl + 1` 到 `Ctrl + 9` 切换实例（macOS 可用 `Command`）。

## 配色
设计令牌集中在 `src/index.css` 顶部。

- 浅色主题以终焉之律者的白甲为主调：实例栏、导航、卡片、日志和设置都用白底，仅用浅灰分隔；深色主题用中性炭灰。两套配色可在 设置 → 通用 里预览。
- 导航保留中性选中底色和正文色竖条。紫色点缀主按钮、运行任务边线、队列操作、筛选和下拉控件；筛选滑片带一抹冷蓝；启停圆钮使用纯色按钮面，保留状态外环。开关随滑块渐亮，队列箭头在悬停或聚焦时朝操作方向轻移，日志跟随状态切换时只淡入图标，均遵循「减少动态效果」。

## 星羽流光动效
位于「运行」卡片 50px 标题行内，从右上角启停圆钮背后向左展开，不额外占用任何版面空间，实现在 `src/components/StarTrail.tsx`（SVG 主体 + Canvas 飘带与亮点 + CSS，无外部资源）。

- **形态**：按参考图左翼的共同翼根绘制三束尖长晶体：上束分叉、近水平中束、细长下束，保留不均匀夹角与羽片间空隙；翼面接近粉白，保留淡紫切面，翼缘带局部粉紫荧光。三条半透明尾流按短、长、短向左上、左、左下延伸。中尾的粉白亮边保持同侧，细薄带身之外叠一层向外淡出的粉紫焰雾，内外散落流动星屑，拖尾远端逐渐转为冷紫，中尾分出一缕细尾后渐隐。翼根固定，带身随风整体小幅摆动；主体等比缩入标题行，翼根藏在圆钮左缘后方。拖尾最高 30fps 绘制，停止、弹窗或页面隐藏时取消循环。
- **时机**：空闲时隐藏；点击运行后三束从同一翼根依次展开，约 1 秒展开完成，切换任务时轻闪，停止时光翼淡出并收起卡片，按原版散出一簇独立淡去的残星，最长约 2 秒。打开弹窗时自动暂停，系统或应用开启「减少动态效果」时直接显示静态翼型，停机不播放残星。展开时序依据静态参考设计。
