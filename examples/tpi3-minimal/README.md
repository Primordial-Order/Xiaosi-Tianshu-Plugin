# TPI 3.0 最小工作台示例

此示例展示一个**纯 UI 工作台（0 工具）**的 TPI 3.0 插件，同时满足 `official_reviewed` 与 `paid_unreviewed` 两个准入分区的校验要求：

- `views/workbench.html` 运行在无顶部横幅（`fullBleed: true`）、跨域隔离（`coi: true`）的确定性源中；
- `customEditors` 接管 `*.note.json` 文件编辑；
- `permissions.workspace.ownedDirs` 允许在无聊天会话打开时免弹窗直写 `.tpi3-notes/` 目录；
- 浏览器侧通过 `../../tpi/tpi-view.mjs` 自动接入 `--tianshu-*` 主题变量、`MessagePort` 二进制通信与 `Cmd/Ctrl+S` 保存钩子。
