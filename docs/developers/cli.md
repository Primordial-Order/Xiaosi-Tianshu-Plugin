# 开发者 CLI 与智能体接入（`xiaosi`）

`xiaosi` 是 XiaoSi 插件库官方开发者命令行工具与 MCP 服务，专为「**开发者把 CLI 交给 AI 智能体，一键授权后自动完成检查、打包、上传与更新**」设计。

## 核心特点

- **浏览器标准授权（OAuth 2.1 + RFC 8628 设备流 + RFC 8252 回环 PKCE + RFC 9449 DPoP）**：智能体运行 `xiaosi login` 后打开授权页；你在浏览器登录、核对终端确认码、勾选最小权限后点授权。智能体永远接触不到你的密码，也不需要粘贴明文令牌。
- **闲置 7 天过期、持续使用自动续期**：开发者会话采用滚动刷新令牌（RFC 9700，用一次换一次，重放即整条授权作废）。只要一直在开发发布，无需反复重新授权；仅在换设备、触发每日限额、改密码/改绑邮箱或手动撤销时才要求重新授权。
- **内置星盾本地预检与完整报告**：本地 `xiaosi check` 复用与服务端完全一致的星盾五道门禁扫描引擎，提前暴露命中文件、行号、脱敏片段与修复建议。
- **一条命令完成首包与更新**：`xiaosi publish` 自动区分未核验账号的首份上传（`/api/v1/developer/intake`）与已核验发布者的正式提交（`/api/v1/submissions`），支持幂等键与 tus 大包断点续传；`xiaosi update --bump patch` 自动升版本并发布。
- **内置 MCP 服务（`xiaosi mcp`）**：符合 MCP `2025-06-18` 规范，附带 `readOnlyHint` / `destructiveHint` / `idempotentHint` 工具注解与 `structuredContent`。

## 安装与下载

- 从开发者工作台或直接下载：`/api/v1/cli/xiaosi.zip`（需要 Node.js 24+）
- 机器自发现入口：`/llms.txt`、`/api/v1/cli/meta`、`/.well-known/oauth-protected-resource`

## 常用命令

| 命令 | 说明 |
|---|---|
| `xiaosi login [--device\|--browser] [--no-wait] [--json]` | 发起浏览器授权；默认设备流（无头沙箱可用），`--browser` 走回环 PKCE |
| `xiaosi whoami [--json]` | 查看当前账号、发布者核验状态、授权范围与插件白名单 |
| `xiaosi logout [--revoke]` | 清除本机令牌并可选通知服务端撤销 |
| `xiaosi init <dir> --id <id> [--tpi 1.0\|3.0]` | 生成插件脚手架、`AGENTS.md` 与 GitHub Actions OIDC 受信发布模板 |
| `xiaosi check [dir] [--lane ...] [--remote] [--json]` | 本地星盾五道门禁扫描 + 清单校验 + 可选云端预检与名称抢注检查 |
| `xiaosi pack [dir] [--out out.zip] [--json]` | 确定性打包并输出 SHA-256 |
| `xiaosi publish [dir] --lane ... --source-url ... --license ... --data-use ... --release-notes ... [--dry-run] [--resumable] [--json]` | 检查 → 打包 → 上传（首包走 intake，后续走 submissions） |
| `xiaosi update [dir] --bump patch\|minor\|major ... [--json]` | 递增版本号并一键发布 |
| `xiaosi status <release-id> [--json]` | 查询审核结论、星盾状态与上架进度 |
| `xiaosi withdraw <release-id> --reason ... --revision ...` | 撤回已提交版本（需授权包含 `releases:withdraw`） |
| `xiaosi rules [rule-id] [--gate G01..G08]` | 查阅星盾五道门禁 40 条公开规则 |
| `xiaosi provenance <release-id> --bundle <file.json>` | 为版本附带 SLSA / Sigstore 来源证明 |
| `xiaosi doctor \| schema \| agent-guide \| mcp` | 环境自检、命令 Schema、智能体指南、MCP stdio 服务 |

## 稳定退出码

| 退出码 | 含义 | 智能体下一步动作 |
|---|---|---|
| `0` | 成功 | 读取 stdout JSON |
| `2` | 参数或用法错误 | 查阅 `xiaosi schema` 修正参数 |
| `3` | 清单校验或星盾扫描未通过 | 读取 `findings` 命中文件、行号与修复建议，修复后重试 |
| `4` | 未登录或授权已失效 | 运行 `xiaosi login --json`，将链接与确认码交由开发者确认 |
| `5` | 版本号或状态冲突 | 递增版本号或检查已有版本 |
| `6` | 网络临时错误或限流 | 退避重试 |
| `7` | 等待人工审核或复核 | 稍后用 `xiaosi status` 查询 |
| `8` | 触发安全护栏需人工处理 | 通知开发者打开工作台或重新授权 |

## 服务端强制安全护栏

1. **DPoP 设备绑定**：访问与刷新令牌绑定本机 Ed25519 密钥指纹，令牌被复制至其他设备即触发安全暂停并邮件通知本人。
2. **每日发布限额**：单个授权会话 24 小时内最多提交 20 次、最多创建 5 个新插件；超限自动暂停授权并发送安全告警邮件。
3. **每次发布邮件通知**：每次提交、星盾拦截/隔离、审核通过/未通过均自动发送邮件至已验证邮箱（天枢登录账号请先在工作台绑定并验证真实邮箱）。
4. **OIDC 受信发布（CI 免长期密钥）**：可在工作台配置 GitHub Actions 仓库 + 工作流 + 环境绑定，通过 `/api/v1/oidc/trusted-exchange` 换取 10 分钟短期凭据。
