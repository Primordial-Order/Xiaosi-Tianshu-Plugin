# TPI 3.0：常驻守护、COI 工作台与 AI 原生扩展

TPI 3.0（`"$tpi": "3.0"`）是天枢·Lyra（`Tianshu·Lyra 1.0+`，承接 `Tianshu 4.1.54` 之后的全新正式代际）推出的高上限、强结构隔离插件协议。在保留操作系统级网络沙箱（macOS Seatbelt、Linux seccomp、Windows AppContainer）的前提下，TPI 3.0 一次性打通了**无会话常驻工作台、零 Base64 二进制流式传输、宿主代理与本机回环桥接、四级比例授权、无横幅全屏 COI 视图以及全模态 AI 原生扩展**。

TPI 1.0 与 TPI 2.0 插件无需改动即可在天枢·Lyra `1.0.x` 上无缝安装与运行（宿主内置代际兼容桥，自动兼容既有 `>=4.0.5` 与 `>=4.0.2 <5.0.0` 发行包）。当你需要构建独立全屏工作台、自定义文件编辑器、接入本地/云端多模态模型或高算力 WebAssembly 视图时，请直接使用 TPI 3.0。

## 运行条件与代际兼容矩阵

| 项目 | 要求与规则 |
| --- | --- |
| 天枢宿主版本 | `engines.tianshu` 与 `xiaosi.release.json` 的 `compatibility.core` 填 `">=1.0.0"`（面向天枢·Lyra 1.x/2.x）或 `">=4.2.0"`。 |
| 历史包兼容桥 | 天枢·Lyra `1.0.x`（`1.0.0 <= core < 3.0.0`，上报 `tpi: "3.0"`）同时兼容 TPI `1.0`、`2.0`、`3.0` 发行包，并自动满足既有 `>=4.0.5` 版本范围。 |
| 支持平台 | `darwin-arm64`、`darwin-x64`、`win32-x64`、`win32-arm64`、`linux-x64`、`linux-arm64`（请只声明实际测试通过的平台）。 |
| 清单 Schema | `/api/v1/tianshu/schemas/manifest-v3`（静态文件：[manifest-v3.schema.json](../schemas/manifest-v3.schema.json)）。 |
| 类型与视图 SDK | [tpi.d.mts](../../tpi/tpi.d.mts)（守护进程侧）与 [tpi-view.d.mts](../../tpi/tpi-view.d.mts) / [tpi-view.mjs](../../tpi/tpi-view.mjs)（视图浏览器侧）。 |

---

## TPI 3.0 四大核心支柱

### 支柱一：常驻工作区守护进程与 `TWF3` 二进制多路复用流式 IPC

TPI 2.0 插件绑定在单个聊天会话生命周期内，且进程间使用单行 4 MiB JSON 通信。TPI 3.0 升级为按 `(accountKey, workspaceRoot, pluginId)` 隔离托管的**常驻守护进程（Persistent Workspace/App Daemon）**：

1. **按需无会话唤醒（`activationEvents`）**：无需打开任何聊天会话，点击侧栏视图、打开匹配后缀的文件、触发命令面板或调用模型通道时即可自动拉起守护进程：
   - `onView:<viewId>`：打开指定视图时唤醒
   - `onCustomEditor:<glob>`：打开匹配文件（如 `*.canvas.json`）时唤醒
   - `onCommand:<commandId>`：执行插件命令或输入框快捷动作时唤醒
   - `onProvider:<kind>`：调用 `llm | embedding | rerank | image | video | tts | stt` 模型通道时唤醒
   - `onSubagent:<id>` / `onWorkflowNode:<id>`：委派专家子代理或执行工作流节点时唤醒
   - `onSessionStart`：会话启动时唤醒（默认值）
   - `onStartupFinished`：天枢启动完成后后台静默就绪（需同时声明 `"background"` 能力）
2. **`TWF3` 零 Base64 二进制帧协议**：守护进程与宿主之间采用 12 字节帧头（`0x54574633` `"TWF3"` + `uint32BE jsonLen` + `uint32BE binLen`）直接携带原始 `Uint8Array` 分块（单帧控制头最大 4 MiB、单块二进制最大 16 MiB，支持 `stream_open / stream_chunk / stream_credit / stream_end` 背压流式传输至 1 GiB），彻底消除 Base64 编码带来的 33% 体积膨胀与 GC 抖动。
3. **可配置算力与原生 SQLite**：
   - `permissions.resources.memoryMb`：`128..4096`（默认 `1024` MiB）；
   - `permissions.resources.workers`：默认 `true`（允许在沙箱子进程内使用 `node:worker_threads` 并行计算）；
   - `host.storage.openDatabase(fileName)`：直接在插件私有数据目录打开 `node:sqlite` 数据库。

---

### 支柱二：流式宿主代理、出口密钥代注入与授权本机回环

插件子进程本身依然处于 OS 网络沙箱断网状态，所有外部与本机通信均经宿主网络网关（`net-broker`）按清单白名单精确代理：

```json
{
  "capabilities": ["net", "secrets"],
  "permissions": {
    "net": {
      "hosts": ["api.openai.com", "*.huggingface.co"],
      "useHostProxy": true,
      "loopback": [
        { "port": 8188, "label": "ComfyUI 本地渲染引擎", "protocols": ["http", "ws"] },
        { "port": 11434, "label": "Ollama 本地模型", "protocols": ["http"] }
      ],
      "allocateLoopback": true,
      "secretHeaders": [
        { "host": "api.openai.com", "header": "Authorization", "secret": "openai_api_key", "prefix": "Bearer " }
      ]
    }
  }
}
```

- **宿主代理与 Fake-IP 兼容（`useHostProxy: true`）**：自动复用天枢配置的 HTTP/HTTPS/SOCKS 代理并兼容 Clash / Surge Fake-IP（`198.18.0.0/15`），同时在出口层永久阻断云厂商元数据地址（`169.254.169.254`、`100.100.100.200`、`fd00:ec2::254`）、Tailscale `4via6` 与天枢平台内部服务域名，杜绝 SSRF 绕过。
- **出口层密钥代注入（`secretHeaders`）**：用户在设置中保存的 API Key 存于系统钥匙串，由宿主出口网关在发包瞬间注入指定域名的 HTTP 请求头（禁止绑定 `"*"`），**原始密钥永远不进入插件进程内存**。
- **流式 HTTP 与双向 WebSocket**：
  - `host.net.fetchStream(url, init)`：流式读取 SSE 文本流或大体积媒体二进制块（最高 1 GiB）；
  - `host.net.connectWebSocket(url, opts)`：支持经宿主代理或授权回环端口建立文本/二进制双向 WebSocket（如实时监听 ComfyUI `/ws` 采样进度）。
- **显式授权本机回环（`loopback` 与 `allocateLoopbackPort`）**：仅放行清单中明确声明的 `127.0.0.1:<port>` 端口，或由 `host.net.allocateLoopbackPort()` 动态分配的临时回环端口（守护进程退出时自动回收）。

---

### 支柱三：四级比例授权体系与一等公民无横幅 COI 工作台

#### 1. 四级比例授权（消除盲目工具级弹窗）

TPI 3.0 废除了「只要声明写权限、连只读工具也每次弹窗」的粗粒度拦截，按实际风险分为四级：

| 等级 | 能力与清单声明 | 交互体验与安全边界 |
| --- | --- | --- |
| **L0 Powerbox** | `capabilities: ["dialog"]` → `host.dialog.openFile / saveFile / openDirectory` | 调用系统原生文件/目录选择器；用户选定后直接签发限路径二进制 `TpiFileHandle`（`readBytes` / `writeBytes`），**零二次确认弹窗**。 |
| **L1 专属目录** | `permissions.workspace.ownedDirs: [".my-plugin"]`（及 `.rivet/plugins/<pluginId>/**`） | 经 `realpath` 防符号链接逃逸校验后，支持**无聊天会话、免弹窗**原子读写二进制与文本状态。禁止指向 `.git`、`.env*`、`.rivet`、`.tianshu`、`.claude`、`.vscode`、`.github`、`node_modules` 或上级目录。 |
| **L2 项目级记住授权** | `permissions.workspace.write: "scoped"`（或 `true`）、`permissions.shell.exec: true` | 首次写入常规项目文件或调用 `host.shell.exec(program, args)`（强制 `shell: false`，免疫命令注入，支持 `allowedPrograms` 白名单）时展示具体路径/参数摘要，用户可勾选「在此项目中始终允许」，并可在「设置 → 插件界面」一键撤销。 |
| **L3 高显著度门禁** | 触碰 `.env*` / `.git/config` / 凭据路径；或 `shell.raw` / `sidecars` | 敏感路径每次强制高危确认且不可静默记住；`shell.raw` 与原生 `sidecars` 仅限 `official_reviewed` 与 `tianshu dev` 模式可用。 |

#### 2. 无横幅一等公民 COI 视图（`tpi-view://`）与工作台插槽

- **跨平台确定性持久源与 COI**：每个 `(账号, 插件)` 分配永久固定的派生源 `tpi-view://<originId>/`（桌面端 Tauri 自定义协议）或 `http://<originId>.localhost:<stablePort>/`（宿主在 `<rivetHome>/plugin-view-port` 与 `<rivetHome>/plugin-view-origin-salt` 持久化回环端口与 256 位随机盐），重启天枢或在嵌入式视图与独立 COI 弹出窗之间切换后，`IndexedDB` 与 `OPFS` 数据保持完全一致；同时原生支持 HTTP `Range`（`206 Partial Content` / `Accept-Ranges: bytes`）流式音视频/模型加载与 `ETag`（`304 Not Modified`）缓存，严格禁止经视图源读取后端 `manifest.entry` 与对 V3 HTML/JS/JSON 暴露 `ACAO: *`。
- **默认开启 COI（`coi: true`）与 `blob: data:` `connect-src`**：响应头自动携带 `Cross-Origin-Opener-Policy: same-origin`、`Cross-Origin-Embedder-Policy: require-corp`、`Cross-Origin-Resource-Policy: cross-origin` 与 `Document-Isolation-Policy: isolate-and-require-corp`，并在 `viewCspV3` 的 `connect-src` 中放行 `blob: data:`，直接解锁 **`SharedArrayBuffer`、多线程 WebAssembly、`ffmpeg.wasm` / Emscripten / Pyodide、Web Worker、WebAudio、`IndexedDB` 与 `WebCodecs`**！
- **声明式视图特性与隐藏保活（`permissions.ui.features` & `retainContextWhenHidden`）**：
  - `permissions.ui.features`：按需声明 `webgpu`、`autoplay`、`clipboard-write`、`fullscreen`、`microphone`（自动映射至 iframe `allow` 策略）以及 `pointer-lock`（自动附加 `allow-pointer-lock` 沙箱位）；
  - `views[].retainContextWhenHidden: true`：切换页面/标签时保留视图 DOM、WebGL 上下文与 WASM 内存，并通过 `{ tpi: 'host', type: 'visibility', visible }` 通知视图暂停/恢复渲染。
- **无顶部横幅整屏沉浸（`fullBleed: true`）**：移除 TPI 2.0 视图顶部的 `.plugin-view-origin` 横幅条，插件画布 100% 占满工作区视口；宿主顶栏面包屑以精致胶囊展示插件来源、项目与会话授权开关、独立 COI 弹出窗按钮及 `DEV` 标记。
- **0ms `--tianshu-*` 主题与毛玻璃令牌同步 + 响应式上下文 `tpi-view.mjs` SDK**：

```js
import { createTpiViewClient } from '../tpi-view.mjs';

const view = createTpiViewClient(); // 自动将宿主浅色/深色/毛玻璃 --tianshu-* 变量注入 :root
const hello = await view.ready();

// 响应式监听宿主上下文与可见性变更（无需重载 iframe）
view.onContext(ctx => renderDocument(ctx));
view.onVisibilityChange(({ visible, reducedMotion }) => setRenderPaused(!visible || reducedMotion));

// 发送/接收原始 Uint8Array 二进制帧（走专用单投递 MessagePort，零 JSON 序列化膨胀）
const { value, binary } = await view.call({ action: 'renderFrame', step: 1 }, {
  binary: new Uint8Array([1, 2, 3, 4]),
});

// 托管自定义文件编辑器（*.canvas.json）：自动绑定 Cmd/Ctrl+S 保存、Cmd/Ctrl+Z 撤销与标签页未保存圆点（•）
const editor = view.registerCustomEditor({
  async onOpen({ filePath, text }) { loadCanvas(filePath, text); },
  async onSave() { return { text: serializeCanvas() }; },
  async onUndo() { undoCanvas(); editor.markDirty(true); },
  async onRedo() { redoCanvas(); editor.markDirty(true); },
});
// 也可主动向宿主派发 save / undo / redo / revert 编辑器动作：
// view.emitEditorAction('save');
```

- **SEP-1865 MCP Apps 原生协议适配**：宿主 `PluginViewFrame` 内置 `jsonrpc: "2.0"` SEP-1865 协议桥——响应 `ui/initialize`（返回宿主能力与 `--tianshu-*` 主题令牌），在收到 `ui/notifications/initialized` 后自动推送 `ui/notifications/tool-input`、`ui/notifications/tool-result` 与 `ui/notifications/host-context-changed`，并安全处理 `ui/notifications/size-changed`、`ui/message` 及仅限 `http(s)://` 的 `ui/open-link`。

- **新增结构化工作台插槽（`contributes.ui`）**：
  - `customEditors`（最多 16 项）：按 `patterns`（如 `["*.canvas.json"]`）接管项目文件可视化编辑；
  - `composerActions`（最多 8 项）：在聊天输入框工具栏挂载快捷动作按钮或弹出面板；
  - `chatRenderers`（最多 16 项）：按 MIME 渲染富交互消息卡片，原生兼容 **MCP Apps (`SEP-1865`) `ui://` 与 `text/html;profile=mcp-app`**；
  - `ambientLayers`（最多 2 项，需 `permissions.ui.ambient: true`）：在工作台毛玻璃底层渲染沙箱化 WebGL 着色器或动态氛围壁纸；
  - **增强版 `@scope` V3 样式表（`permissions.ui.stylesheet: true`）**：在保持登录、授权、付款、审批卡片与插件中心（`[data-tpi-protected]`）100% 不可触碰的前提下，TPI 3.0 样式表额外开放 `--*` 自定义属性、`@keyframes`、`@container`、装饰性伪元素（`::before`、`::after`，`content` 限空串 `""` / `none`）以及排版与色彩属性。

#### 3. 原生跨平台系统媒体会话 API（`capabilities: ["media"]` → `host.media`）

面向歌词同步、动态音乐氛围层、桌宠联动与专注伴奏等场景，TPI 3.0 原生内置低延迟、事件驱动的系统媒体会话桥（Windows 原生 WinRT SMTC、macOS Apple Music / Spotify、Linux MPRIS2），**无需调用 PowerShell，也无需自编原生 `sidecar`**：

```json
{
  "capabilities": ["ui", "net", "media"],
  "permissions": {
    "media": {
      "read": true,
      "artwork": true,
      "control": false
    }
  }
}
```

- **守护进程侧（实时监听 QQ 音乐 / 网易云音乐 / 酷狗 / Spotify / 浏览器等）**：
  ```js
  const stop = host.media.onDidChange(event => {
    // 事件由宿主原生 SMTC / MPRIS2 实时推送，附带精确的 positionMs 与 positionUpdatedAtMs
    void host.ui.post('lyrics', { type: 'media', session: event.session });
  });
  // 如声明了 permissions.media.control: true，还可执行切歌与进度跳转：
  // await host.media.control('toggle');
  // await host.media.seek(42_500);
  ```
- **视图侧（零 IPC 抖动 60/120fps rAF 歌词渲染）**：
  ```js
  import { createTpiViewClient, interpolateMediaPosition } from '../tpi-view.mjs';
  const view = createTpiViewClient();
  let latest = null;
  view.onPush(msg => { if (msg?.type === 'media') latest = msg.session; });
  function tick() {
    if (latest) renderLrcAt(interpolateMediaPosition(latest));
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  ```
- 仅 `permissions.media.control: true` 记为高风险披露项；纯读取媒体元数据与时间轴（`read: true` / `artwork: true`）在**全部分区（含 `paid_unreviewed` 付费分区）直接可用**。

---

### 支柱四：AI 原生全模态扩展

1. **不透明二进制句柄 `TpiArtifactHandle`（零 Base64 污染上下文）**：
   所有生图、生视频、语音合成与工作流节点产出的媒体字节均落盘于工作区受限存储 `.rivet/artifacts/{images,videos,audio,files}/`，在工具返回值和模型上下文中只传递轻量的 `TpiArtifactHandle`（含 `artifactId`、`mimeType`、`byteLength`、`sha256`、`filePath`），绝不把数兆 Base64 塞进 LLM 上下文窗口。
2. **KV-Cache 零折损动态工具与两级懒加载**：
   - `host.tools.register / update / unregister`：支持在运行时动态增删工具。宿主自动将工具表变更缓冲至**下一轮用户输入边界（User Turn Boundary）**按字典序原子采纳，绝不在多步工具调用中途篡改前缀破坏 95%+ 的 KV Cache 命中率！
   - `deferLoading: true` / `readOnly: true`：在运行时 `activate()` 返回的 `TpiToolDefinitionV3` 或 `host.tools.register(...)` 中声明 `deferLoading: true` 后，完整 JSON Schema 不占用常驻冻结前缀，仅在模型检索匹配时按需激活注入。（注：上架 XiaoSi 的 XPI 发行包在 `tianshu.plugin.json` 静态 `contributes.tools` 中仅填写 `{ "name", "description" }`，以确保与签名安装计划 `planSchema` 严格一致。）
3. **统一 7 类全模态模型通道（`contributes.providers`）**：
   需声明 `"providers"` 能力，插件可向天枢模型目录与媒体引擎注入：`llm`（支持流式 `text-delta`、`reasoning-delta`、`tool-call` / `tool-call-delta`、视觉附件与 `supportsCacheControl` 提示词缓存控制）、`embedding`、`rerank`、`image`（文生图/图生图/局部重绘）、`video`（文生视频/图生视频 + 阶段进度回调）、`tts`（语音合成）与 `stt`（语音识别）。
4. **星域专家子代理（`contributes.subagents`）**：
   需声明 `"subagents"` 能力。声明专属 `persona`、`preferredEffort` 与工具白名单 `tools`。当主代理通过 `delegate_task` 委派 `<pluginId>:<subagentId>` 时，子代理仅获得白名单内的内置工具与本插件工具，遵循最小权限辐条隔离。
5. **强类型多模态工作流 DAG 节点（`contributes.workflowNodes`）**：
   需声明 `"workflowNodes"` 能力。支持 `text | number | boolean | json | image | audio | video | file | artifact | any` 强类型输入输出端口，上下游节点通过 `TpiArtifactHandle` 零拷贝串联，支持 ComfyUI 风格内容寻址缓存（`cacheKey` / `cached`）、流式阶段进度（`ctx.onProgress`）、LangGraph 风格人机协同中断恢复（`ctx.interrupt` / `resumeValue`），并可一键封装为单个可调用 AI 工具（Workflow-as-a-Tool）。
6. **MCP 2025-11-25 宿主采样与结构化用户输入（`permissions.ai`）**：
   - `permissions.ai.sampling: true`（可配 `maxSampleTokens: 256..65536`）：通过 `host.ai.sample(...)` 复用用户当前配置的天枢模型完成文本或 JSON Schema 结构化推理，无需二次填写 API Key；
   - `permissions.ai.elicitation: true`：通过 `host.elicit({ mode: 'form' | 'url', ... })` 向用户请求结构化表单确认或外链授权（敏感凭据绝不进入模型上下文）。

---

## `tianshu dev` 本地热重载开发工作流

开发阶段无需反复打包签名 ZIP。天枢提供显式受控的本地开发加载通道：

1. 使用开发套件初始化 TPI 3.0 骨架：
   ```bash
   npm run plugin -- init ./my-studio --id my-studio --tpi 3.0
   ```
2. 启动天枢桌面端或内核时，通过环境变量 `RIVET_TPI_DEV_DIRS` 指定本地插件目录（多个目录在 macOS/Linux 下用 `:` 分隔，Windows 下用 `;` 分隔）：
   ```bash
   RIVET_TPI_DEV_DIRS="/path/to/my-studio" tianshu
   ```
3. **实时热重载与安全隔离**：
   - 宿主仅对 `RIVET_TPI_DEV_DIRS` 中显式列出的目录开启 `devMode: true`（顶栏胶囊显示 `DEV` 标记），监听源码与视图变更自动热重启守护进程；
   - 非开发目录继续严格执行 XiaoSi 发行包签名与完整性校验，杜绝工作区恶意目录自启动。
4. 本地验证完成后，用开发套件打包并执行与线上完全一致的离线预检：
   ```bash
   npm run plugin -- pack ./my-studio ./my-studio.zip \
     --release-id rel_my_studio_100 --publisher-id YOUR_PUBLISHER_ID \
     --source-commit $(git rev-parse HEAD) --platforms darwin-arm64,win32-x64,linux-x64
   npm run plugin -- validate ./my-studio.zip --lane paid_unreviewed
   ```

---

## `official_reviewed` 与 `paid_unreviewed` 准入能力对照表

TPI 3.0 大幅扩展了**付费授权 · 未经官方审核（`paid_unreviewed`）**分区的可用能力：由于 OS 网络沙箱、出口代理 SSRF 拦截、四级比例授权与 `@scope` 界面保护均由天枢宿主在架构层强制执行，付费分区插件可以直接构建**纯 UI 全屏工作台（允许 0 工具）、自定义编辑器、WASM 高算力视图、流式代理/本机回环客户端以及全模态 AI 模型通道**！

仅以下 **5 项高特权能力** 严格保留给**免费官方审核（`official_reviewed`）**分区（以及本地 `tianshu dev` 模式）：

| 能力 / 权限项 | `paid_unreviewed`（付费未审核） | `official_reviewed`（官方已审核） | 说明 |
| --- | --- | --- | --- |
| 纯 UI 工作台 / 自定义编辑器（0 工具） | 允许 | 允许 | TPI 3.0 不再强制付费包必须声明工具 |
| 核心 v1 `.wasm` 模块（<= 64 MiB） | 允许 | 允许 | 支持 COI 多线程 WASM 与 Web Worker |
| V3 增强版 `@scope` 样式表与 `ui.overrides` | 允许 | 允许 | 登录、付款、审批卡片与插件中心受宿主硬隔离保护 |
| 具名域名流式联网 + 宿主代理 + `secretHeaders` | 允许 | 允许 | 最多 64 个具名主机或 `*.domain`，出口阻断内网/元数据 IP |
| 显式本机回环 `net.loopback` / `allocateLoopback` | 允许 | 允许 | 仅限清单声明的端口（如 Ollama `11434`、ComfyUI `8188`） |
| L0 `dialog` / L1 `ownedDirs` / L2 `workspace.write` (`'scoped'`) | 允许 | 允许 | 项目级授权随时可在设置中一键撤销 |
| L2 参数化进程执行 `shell.exec`（`shell: false`） | 允许（需声明明确 `allowedPrograms`，禁填 `sh`/`bash`/`zsh`/`cmd`/`powershell`/`pwsh`/`node`/`python`/`deno`/`bun`/`ruby`/`perl`/`php`/`osascript`/`sudo`/`awk`/`sed`/`find` 等解释器与版本变体如 `python3.12`/`node24`） | 允许 | 禁止 Shell 元字符拼接，每次新项目需用户批准 |
| AI 模型通道 `providers` / `subagents` / `workflowNodes` | 允许 | 允许 | 全 7 类多模态通道与强类型 DAG 节点均开放 |
| 系统媒体会话 `media`（Windows SMTC / macOS / MPRIS2） | 允许 | 允许 | 读取曲目与时间轴低风险开放；`permissions.media.control: true` 显著标注 |
| 当前会话上下文 `conversations.current` / `models.complete` | 允许 | 允许 | 均在安装计划与详情页显著标注高风险提示 |
| **1. 全网通配 `net.hosts: ["*"]`** | **拒绝** | 允许（人工严审） | 付费分区必须列出明确域名或 `*.domain` |
| **2. 原始 Shell 命令 `permissions.shell.raw: true`** | **拒绝** | 允许（人工严审） | 付费分区请改用参数化 `shell.exec(program, args)` |
| **3. 原生二进制辅助进程 `sidecars`（及 `sidecars/` 原生可执行文件）** | **拒绝** | 允许（人工严审） | 官方分区包内原生二进制必须位于 `sidecars/` 且在 `contributes.sidecars` 逐平台声明 |
| **4. 历史会话转录 `permissions.conversations.history: true`** | **拒绝** | 允许（人工严审） | 防止未审核插件批量读取项目历史对话记录 |
| **5. 接管内置工具 `supersedes`** | **拒绝** | 允许（人工严审） | 防止未审核插件静默劫持 `read_file` 等核心工具 |

---

## 完整 TPI 3.0 清单示例

```json
{
  "$tpi": "3.0",
  "kind": "tianshu.plugin",
  "id": "multimodal-workbench",
  "displayName": "多模态创作工作台",
  "version": "1.0.0",
  "description": "无横幅 COI 画布工作台、本地 ComfyUI 回环桥接与全模态生成节点",
  "entry": "dist/index.mjs",
  "engines": { "tianshu": ">=1.0.0" },
  "activationEvents": [
    "onView:studio",
    "onCustomEditor:*.studio.json",
    "onProvider:image",
    "onSessionStart"
  ],
  "capabilities": [
    "tools", "ui", "net", "workspace", "dialog", "secrets",
    "providers", "subagents", "workflowNodes"
  ],
  "permissions": {
    "net": {
      "hosts": ["api.openai.com", "api.siliconflow.cn"],
      "useHostProxy": true,
      "loopback": [{ "port": 8188, "label": "ComfyUI 本地渲染引擎", "protocols": ["http", "ws"] }],
      "allocateLoopback": true,
      "secretHeaders": [
        { "host": "api.openai.com", "header": "Authorization", "secret": "openai_key", "prefix": "Bearer " }
      ]
    },
    "workspace": {
      "read": true,
      "write": "scoped",
      "ownedDirs": [".multimodal-workbench"]
    },
    "resources": {
      "memoryMb": 1024,
      "workers": true
    }
  },
  "contributes": {
    "tools": [
      { "name": "studio_inspect", "description": "读取当前多模态画布状态" },
      { "name": "studio_export_bundle", "description": "导出高清渲染资产包" }
    ],
    "ui": {
      "views": [
        { "id": "studio", "title": "多模态工作台", "entry": "views/studio.html", "coi": true, "fullBleed": true }
      ],
      "navigation": [{ "view": "studio", "icon": "assets/icon.svg", "order": 10 }],
      "customEditors": [
        { "id": "studio-doc", "view": "studio", "displayName": "多模态工程编辑器", "patterns": ["*.studio.json"] }
      ],
      "composerActions": [
        { "id": "quick-inspire", "label": "灵感生图", "view": "studio", "icon": "assets/spark.svg" }
      ],
      "chatRenderers": [
        { "id": "mcp-media-card", "mime": "text/html;profile=mcp-app", "view": "studio" }
      ]
    },
    "providers": [
      { "id": "local-flux", "kind": "image", "label": "ComfyUI Flux 生图" },
      { "id": "wan-video", "kind": "video", "label": "Wan 2.1 生视频" },
      { "id": "cosy-tts", "kind": "tts", "label": "CosyVoice 语音合成" }
    ],
    "subagents": [
      {
        "id": "visual-director",
        "displayName": "视觉导演",
        "description": "负责分镜脚本拆解与多模态画面调度",
        "persona": "你是资深视觉导演，擅长将叙事拆解为精确的镜头语言与生成参数。",
        "tools": ["studio_inspect", "generate_image"]
      }
    ],
    "workflowNodes": [
      {
        "id": "render-shot",
        "label": "渲染分镜画面",
        "category": "multimodal",
        "inputs": { "prompt": { "type": "text", "required": true } },
        "outputs": { "frame": { "type": "image" } }
      }
    ]
  }
}
```
