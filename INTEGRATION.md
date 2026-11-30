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
- 主页面保持原版的四区结构与紧凑比例：左侧实例栏、独立浮起的实例导航卡片、「运行 / 等待 / 终止」三张队列卡片、右侧内嵌浅灰终端槽的日志卡片。
- 实例栏用**月满 / 月缺**表示准备状态：已就绪的实例是带微星芒的满月，未就绪的实例是一弯残月，切换就绪状态时月相平滑盈亏过渡；底部保留两枚立体圆形控制钮（调度器启停 + 设置）。
- 导航卡片随菜单内容自适应高度，「主页」置顶堆叠排列，分组标题加分割线，右侧细竖条指示当前页。
- 「运行」卡片在空闲时收起下方内容，不留多余空白；启停按钮在待开始与运行中保持同一枚立体白底圆钮，待开始时外圈有呼吸微脉冲，运行时点亮渐变光环并从背后漾出星羽流光。
- 下拉选择、开关、数字步进、路径浏览均为统一风格的自定义控件，支持完整键盘操作；设置按「实例 / 调度 / 通知 / 通用 / 关于」分类并支持搜索。
- 快捷键：`Ctrl + ,` 打开设置，`Ctrl + 1` 到 `Ctrl + 9` 切换实例（macOS 可用 `Command`）。

## 配色
设计令牌集中在 `src/index.css` 顶部。

- 默认浅色主题：白色卡片浮在 `#f4f4f6` 浅灰桌面上，墨色文字与主按钮；深色与「跟随系统」可在 设置 → 通用 里选择。
- 紫色（`--accent`）克制地用于开关开启态、文字链接、下拉选中勾、焦点环与搜索高亮。
- 粉紫渐变只属于「正在运行」的状态与开始按钮的微脉冲提示，空闲界面保持清爽白净。

## 星羽流光动效
位于「运行」卡片 50px 标题行内，从右上角启停圆钮背后向左流淌，不额外占用任何版面空间，实现在 `src/components/StarTrail.tsx`（Canvas 2D，无外部资源）。

- **形态**：根部藏在圆钮正后方，一条微 S 弧的粉白—紫—靛蓝夜空丝带向左舒展消散，带内星点向后漂移闪烁，上方单侧扬起三片纤长的流线弧羽，末端化作细碎星屑飘散。
- **时机**：空闲时不绘制、不占帧；点击运行时随任务条展开并迸出微光，切换任务时轻闪，停止时化作星屑散去并收起卡片。打开弹窗时自动暂停，开启「减少动态效果」时保持静态。
