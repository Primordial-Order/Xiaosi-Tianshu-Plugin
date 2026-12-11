# Tianshu 开发者文档

TPI（Tianshu Plugin Interface）定义插件如何进入天枢的会话、注册工具和使用宿主能力。XPI 是 XiaoSi插件库的发行协议，负责发现版本、发布审核、安装授权和签名校验。按快速开始创建插件并在天枢验证，再通过开发者中心或 CI 提交精确版本。

## 从这里开始

| 我想做什么 | 阅读 |
| --- | --- |
| 创建并试运行第一个文本统计工具 | [快速开始](quickstart.md) |
| 声明插件 ID、入口、工具、权限和宿主版本 | [清单与兼容性](manifest.md) |
| 实现工具，处理会话数据、生命周期与取消 | [TPI SDK 与运行时](sdk.md) |
| 申请联网、文件、命令等能力，或给天枢添加界面 | [TPI 2.0：隔离运行与界面接口](tpi2.md) |
| 构建常驻守护进程、无横幅 COI 全屏工作台、流式代理/回环与 AI 原生全模态扩展 | [TPI 3.0：常驻守护、COI 工作台与 AI 原生扩展](tpi3.md) |
| 打包、选择分区、申请审核或撤回版本 | [打包、发布与更新](publishing.md) |
| 查阅星盾五道门禁（G01–G08）审核规则、命中报错与修复建议 | [星盾安全审核规则与报错排查](starshield.md) |
| 从构建流水线校验、提交并跟踪版本 | [开发者 API 与 CI](api.md) |
| 集成宿主设备证明和固定云端巡检 | [设备证明与云端巡检](security.md) |

## 下载和契约

文档中以 `/` 开头的站点路径都相对于运行实例的可信站点源。

- [TPI 类型声明](../../tpi/tpi.d.mts)、[TPI 3.0 视图 SDK 类型](../../tpi/tpi-view.d.mts)与[运行时模块](../../tpi/tpi-view.mjs)，以及[完整开发者手册 PDF](../downloads/Xiaosi插件库开发者手册.pdf)和 [Word](../downloads/Tianshu插件开发者手册.docx)。
- 开发者中心（`/developers/authorization`），管理插件 ID、发行版本、付费测试资格和 CI 凭据。
- 能力发现（`/api/v1/tianshu/capabilities`）与 [OpenAPI 3.1](../openapi.json)，查询服务当前开放的能力并生成接口客户端。
- [TPI 1.0 清单](../schemas/manifest.schema.json)、[TPI 2.0 清单](../schemas/manifest-v2.schema.json)、[TPI 3.0 清单](../schemas/manifest-v3.schema.json)、[发行记录](../schemas/release.schema.json)和[内容摘要表](../schemas/contents.schema.json)的 JSON Schema。

## 支持范围

插件库接收 TPI 1.0、TPI 2.0 和 TPI 3.0 的 JavaScript agent 发行包（TPI 2.0 需要天枢 4.0.5 及以上或天枢·Lyra 1.0+；TPI 3.0 需要天枢·Lyra `>=1.0.0` 或 `>=4.2.0`，macOS、Linux、Windows 三端均受系统级网络沙箱保护）。TPI 3.0 的免费官方审核分区与付费未审核分区均支持附带核心 v1 `.wasm` 模块（单文件最大 64 MiB）、纯 UI 工作台、自定义编辑器、流式代理联网与 AI 模型通道；仅 5 项高特权能力（`net *`、`shell.raw`、`sidecars`、`conversations.history`、`supersedes`）保留给官方审核分区。所有发行包使用 `stable` 通道、数据模式 `1` 和迁移类型 `none`。
