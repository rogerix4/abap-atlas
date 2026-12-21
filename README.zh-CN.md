[English](README.md) · **简体中文**

<div align="center">

# abap-atlas

### 让 agent 干 ABAP 的活：读取、修改、检查、激活、测试与传输 ABAP 对象

**不用 Eclipse，不做 GUI 自动化。走 ADT REST API，每次改动都回读验证。**

![version](https://img.shields.io/github/package-json/v/rogerix4/abap-atlas?style=flat-square)
![CI](https://github.com/rogerix4/abap-atlas/actions/workflows/ci.yml/badge.svg?branch=main)
![CodeQL](https://github.com/rogerix4/abap-atlas/actions/workflows/codeql.yml/badge.svg?branch=main)
![platforms](https://img.shields.io/badge/platforms-4-blue?style=flat-square)
![MCP tools](https://img.shields.io/badge/MCP_tools-94-blue?style=flat-square)
![ABAP](https://img.shields.io/badge/ABAP-7.50%20to%208.16-0a7aba?style=flat-square)
![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen?style=flat-square)
![License](https://img.shields.io/badge/license-PolyForm--Noncommercial--1.0.0-orange?style=flat-square)

**[快速开始](#2-快速开始) · [能做什么](#3-能做什么) · [不做什么](#4-不做什么) · [安全模型](#5-安全模型) · [文档](#7-文档)**

</div>

---

> [!IMPORTANT]
> **公开发布的是受限版本：只启动开发系统，工具面也收窄。**
>
> 安装包为 Windows、macOS、Linux 各带一份 server，启动时拉起与当前平台匹配的那一份，工具全部由
> 它提供，没有配置能改选。公开发布的只有受限版本；同一套代码的完整构建能启动任意模式的系统、
> 也带完整的工具面，只是不对外发布。
>
> 受限版本启动 `startSystems` 列出的系统，每个都是 `mode: "dev"`。`startSystems` 为 `[]` 时启动全部
> 已配置的开发条目，QAS 与 PRD 条目在启动时被丢弃；列表里点名这类条目则直接拒绝。这是数据安全上的
> 取舍（见第 5 节），不是做不到。未启动的系统不会被加载、连接或列出。
>
> 工具面同样按发布决定裁剪：`tools/list` 只带这一版提供的核心集，其余工具经 `adt_help` 查参数、
> `adt_invoke` 调用，schema 是按需给出的答案，不再每次请求都付一遍。哪些章节不提供、为什么，见
> [docs/RELEASE-PROFILE.zh-CN.md](docs/RELEASE-PROFILE.zh-CN.md)。

> [!IMPORTANT]
> 目标系统必须启用 ADT，且配置的用户有权使用 ADT。
> 本服务器是 ADT REST API 的客户端，与 Eclipse ABAP Development Tools 用的是同一套 API，
> 不需要安装 Eclipse。

## 1. 它保证什么

ADT 的状态码不是结论。四条规则贯穿每个工具。

1. **写入由回读证明。** ADT 会对一个还不能用的对象回 `200`，所以写入后会再读一次源码，与写进去的内容比对，
   激活后会重读未激活清单，删除后会再问一次对象是否存在。任何不一致都是失败，不是完成。
2. **策略属于系统，不属于进程。** 能力开关、模式、包白名单与对象名白名单按这个顺序判定，任何一层
   都可以拒绝。
3. **没有证据的应答按没有证据报告。** 一个回 `200` 但正文为空、或正文脱离另一个字段就没有意义的
   资源，以 `E_CAPABILITY_MISSING` 作答并点名该资源，绝不计为成功。
4. **能力从 discovery 读。** 每个会话读一次 `/sap/bc/adt/discovery` 并据此校验每条路径。拼错的路径
   以 `E_CAPABILITY_MISSING` 作答并给出最接近的已公布路径，而不是裸的 `404`。

### 1.1 配套 skill：abap-atlas-skill

[`abap-atlas-skill`](https://github.com/rogerix4/abap-atlas-skill) 是一个独立仓库，消费本服务器的
工具面：它管流程、判断与 ABAP 知识，本服务器管工具面与背后的远端事实。两边只共享一条契约：
运行中服务器的自描述面（`tools/list`、`adt_help`、`adt_catalog_search`）加上下面这份薄声明。
同一段生成块在两个仓库的 README 里各有一份，由 `abap-atlas-skill` 的 `node tools/sync-contract.mjs`
写入，并由它的契约测试对着运行中的服务器核对（不连 SAP）。

skill 侧按「薄路由 → 块地图 / 任务卡 → gotchas / 参考册」组织：块地图的卡清单由卡片 `description`
生成；先判只读/设计与变更/交付两种模式、再判 ABAP 语言版本与 Clean Core 扩展层级；零例外规则优先交给
MCP 入口与脚本；改 description、卡片或工具面后跑触发/行为评测与契约检查。

<!-- abap-atlas:contract:begin -->
```mermaid
flowchart LR
  atlas["abap-atlas<br/>MCP server<br/>tools · policy · read-back"]
  skill["abap-atlas-skill<br/>workflows · platform gates · evidence"]
  atlas -->|"runtime: MCP self-description<br/>tools/list · adt_help · adt_catalog_search"| skill
  skill -.->|"dev: contract test<br/>tools/check.mjs"| atlas
  atlas -.->|"release: repository_dispatch"| skill
```

Contract: server `abap-atlas` · tool prefix `adt_` · compatible with `>=1.0.0 <2.0.0`
<!-- abap-atlas:contract:end -->

## 2. 快速开始

```mermaid
flowchart TD
  A["Node.js 22 或更高版本"] --> B["克隆仓库或取 release tarball<br/>npm ci、npm run build、npm link"]
  B --> C["复制 abap-atlas.config.example.jsonc 为<br/>abap-atlas.config.jsonc 并填系统"]
  C --> D["abap-atlas doctor<br/>打印生效策略"]
  D --> E["在客户端注册 MCP server<br/>server 名：abap-atlas"]
  E --> F["配合 abap-atlas-skill 使用流程、<br/>任务卡与 ABAP 知识"]
```

### 2.1 安装

本包通过这个仓库分发，不经 registry：克隆、构建、把命令链到 PATH 上。

```bash
git clone https://github.com/rogerix4/abap-atlas.git
cd abap-atlas
npm ci
npm run build
npm link            # 把 `abap-atlas` 链到 PATH；不链也可以直接 `node dist/index.js`
```

需要 **Node 22 或更高版本**。每个 Release 都会附上它构建的 tarball：从
[Releases](https://github.com/rogerix4/abap-atlas/releases) 下载 `abap-atlas-<版本>.tgz`，或者在
checkout 里用 `npm pack` 自己打一个，再用 `npm install -g ./abap-atlas-<版本>.tgz` 装上。

包是自包含的：它为 `win32-x64`、`darwin-arm64`、`darwin-x64`、`linux-x64` 各带一份 server。启动时挑与当前平台
匹配的那一份，先校验再拉起；包里没有的平台会返回 `E_UNSUPPORTED` 并点名它找过的路径。从源码构建的方法见
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

### 2.2 配置

包里带着 `abap-atlas.config.example.jsonc`；把它拷到你启动服务的目录：

```bash
cp abap-atlas.config.example.jsonc abap-atlas.config.jsonc
```

每个启动的条目需要 `endpoint.url`、`endpoint.client` 与 `"mode": "dev"`。`endpoint.language` 可省略：
省略时不发 `sap-language`，会话按登录用户自己的语言运行。`auth` 只说这个系统怎么登录，缺省是
`{ "type": "basic" }`，别的都不写：用户名与密码由一次性的登录表单（`adt_auth_login`）问一次，存在
这台机器的凭据存储里。没有浏览器的机器可以用终端写同一条记录：`abap-atlas secret set <系统> <用户名>`，
secret 从 stdin 进。该文件写有真实主机名，因此已被 gitignore。每个键的说明在
[docs/CONFIGURATION.zh-CN.md](docs/CONFIGURATION.zh-CN.md)。

### 2.3 验证

```bash
abap-atlas doctor --config ./abap-atlas.config.jsonc
```

`doctor` 先打印镜像行，然后解析凭据、取 CSRF 令牌、读 discovery，并打印正在运行的系统的策略：

```text
policy s4-dev (dev): read,write,activate,data_preview,sql | packages $TMP,Z*,Y*
```

某一行里少了的能力，是被模式或合并过程去掉的。失败的那一行会点名系统与错误码，只要有系统失败，
`doctor` 就以非零状态退出。

### 2.4 接一个客户端

<details>
<summary><strong>VS Code</strong></summary>

写进 `.vscode/mcp.json` 或用户级的 MCP 配置：

```json
{
  "servers": {
    "abap-atlas": {
      "type": "stdio",
      "command": "abap-atlas",
      "args": ["--config", "<absolute path>/abap-atlas.config.jsonc"]
    }
  }
}
```

</details>

<details>
<summary><strong>Claude Code</strong></summary>

```bash
claude mcp add abap-atlas -- abap-atlas --config <absolute path>/abap-atlas.config.jsonc
```

</details>

<details>
<summary><strong>任意 stdio 客户端</strong></summary>

```json
{
  "command": "abap-atlas",
  "args": ["--config", "<absolute path>/abap-atlas.config.jsonc"]
}
```

</details>

没有跑 `npm link` 时，客户端直接指入口：`"command": "node", "args": ["<absolute path>/dist/index.js",
"--config", "<absolute path>/abap-atlas.config.jsonc"]`。

凭据不是客户端的环境变量：服务从这台机器的凭据存储里读，或者从配置里给该系统写的 `env:`/`file:` 引用里读，
所以不会有 secret 写进客户端的配置。

`--system <id>` 把该系统设为进程的主系统：它成为 `startSystems` 的唯一一项，并在启动时校验。调用
省略 `system` 时地址就是主系统（`startSystems` 的第一项）；没有任何工具（包括 `adt_object_delete`）要求必须显式给 `system`。

## 3. 能做什么

完整目录是 **94 个工具、206 个 action**；发布的受限构建提供 **68 个工具、122 个 action**。两者的
`tools/list` 都只带核心集（full 23 个、受限 22 个），其余工具先经 `adt_help` 查参数、再由 `adt_invoke`
调用。完整目录里 62 个工具带 `action` 参数，把同一个名词下的多个动词收在一起；混合读写的工具把只读
action 留在原名下，把写和删放在 `<tool>_write` / `<tool>_delete`。接受 `type` 的工具认 29 个仓库对象键（`adt_navigate action=object_types_list` 打印当前清单），
另加 8 个 ADT 没有资源的对象键：`SHLP`、`DYNP`、`CUAD`、`SSFO`、`SSST`、`TRAN`、`ENHS`、`ENHO`。
这些类型能被建、读、改、删到哪一步随版本不同；做不到的那一步会在发出请求之前被拒绝，而
[RELEASE-PROFILE.md](docs/RELEASE-PROFILE.zh-CN.md) 列出的那些章节整体不受支持，按工具名和对象类型拒绝。

| 任务 | 工具 |
| --- | --- |
| 查找与读取对象 | `adt_search`、`adt_object_meta`、`adt_object_read`、`adt_object_bundle`、`adt_outline`、`adt_element_info` |
| 搜索源码文本 | `adt_text_search` - 快速搜索列出候选，服务器逐个读取并在本地匹配，给出真实行号 |
| 修改源码 | `adt_object_write`、`adt_object_patch`、`adt_object_create`、`adt_object_delete` - 加锁、写入、回读、比对；删除前备份，删除后确认 |
| 修改类方法 | `adt_class_method` - `list` 看签名，`create` 建声明与桩，`update` 换签名，`delete` 同时移除两者 |
| 检查与激活 | `adt_object_check`、`adt_object_activate`、`adt_inactive_list`、`adt_lock` - 激活以未激活清单为准 |
| 系统事实 | `adt_system_facts` - 版本、组件、客户端、用户、服务器、包设置、重入票据 |
| 质量 | `adt_atc`、`adt_quality`、`adt_format` - ATC 发现项带位置、优先级与快速修正类别；`unit_run` 给断言文本与源码行 |
| 数据 | `adt_data_preview`、`adt_data_sql` - 表或视图的前几行；一条只读 `SELECT` |
| 诊断 | `adt_dump`、`adt_application_log`、`adt_trace`、`adt_logpoint` |
| 屏幕与事务码 | `adt_screen`、`adt_gui_status`、`adt_gui_title`、`adt_transaction` - dynpro、CUA 状态与标题、事务码 |
| 字典与 CDS | `adt_ddic`、`adt_cds`、`adt_bopf` |
| ABAP Cloud | `adt_cloud` - 就绪性判定与逐项原因，以及对象的 API 发布契约 |
| SmartForms | `adt_smartform` - 打印函数模块、表单与样式的 Form Builder XML，在 `$TMP` 里保存与激活 |
| 其它 | `adt_call`、`adt_repository`、`adt_any_object`、`adt_catalog_search` |

哪个 action 属于哪个工具，以运行时 `adt_catalog_search` 返回的目录为准。

## 4. 不做什么

| 不提供 | 原因 |
| --- | --- |
| 交互式调试器 | 它是有状态会话，工具调用留不住；在共用的客户端上设断点会停住别人的工作 |
| 执行任意 ABAP | ABAP 没有沙箱，包白名单约束不了代码在运行期做什么 |
| 应用 ATC 快速修正 | `adt_atc` 只返回候选的 deltas，不写回任何对象；套用由编辑器完成 |
| 写消息长文本 | 长文本资源是只读的；写它等于往经典表里插一条未经校验的记录 |
| 启动后台作业 | 作业调度属于系统自己的管理界面 |
| 编辑 dynpro、Web Dynpro、BSP 或自由式 UI5 | 这些不是 ADT 资源；SmartForm 工具搬运整份 XML 文档，不改布局 |
| 客户端复制 | 客户端复制是管理事务，不是 ADT 集合 |

服务器也不会越过所配置用户在 SAP 里的权限，并且不会报告一个它没有验证过的成功。

## 5. 安全模型

策略属于系统。同一个进程里，开发系统可以可写而生产系统只读；根 `policy` 是模板，
`systems[].policy` 只写差异。

| 模式 | 读 | 写 | 激活 | 数据预览 | sql |
| ---- | -- | -- | ---- | -------- | --- |
| `dev` | 是 | 是 | 是 | 是 | 是 |
| `qas` | 是 | 否 | 是 | 是 | 是 |
| `prd` | 是 | 否 | 否 | 是 | 否 |

```jsonc
"systems": [
  {
    "id": "S4",
    "mode": "dev",
    "policy": {
      "capabilities": { "read": true, "write": true, "activate": true },
      "writePackages": ["$TMP", "Z*", "Y*"],
      "writeObjects": ["Z*", "Y*"]
    }
  },
  { "id": "ECC", "mode": "prd", "policy": { "capabilities": { "read": true } } }
],
"policy": { /* defaults for every system */ }
```

检查按顺序执行，任何一层都可以拒绝：

1. 能力开关：`E_CAPABILITY_DISABLED`。
2. 系统模式：`E_MODE_FORBIDDEN`。
3. 包白名单：`E_PACKAGE_FORBIDDEN`。
4. 对象名白名单：`E_OBJECT_FORBIDDEN`，在任何请求离开服务器之前。

`sql` 由 `policy.sqlKeywords` 约束，该清单初始为空，因此每个写动词都在语句发出前被拒绝；只有 `dev`
在显式列出某个动词后才放行，`qas` 与 `prd` 无论列出与否都是只读。凭据是引用，并在请求日志里脱敏。
`exclude` 是更细的控制：被排除的工具根本不进 agent 的工具清单。

拒绝会点名系统与要改的键；错误码与处置办法见 [docs/CONFIGURATION.zh-CN.md](docs/CONFIGURATION.zh-CN.md) 的排错一节。

## 6. 开发

```bash
npm install
npm run build      # 把 src/ 编译到 dist/
npm run check      # 类型检查 src/ 与 gates/
npm run gates      # 架构门禁与文档检查
npm run doctor     # 连每个已配置的系统并打印其策略
```

`npm run gates` 跑本仓库保留的静态检查，`npm run verify` 再加上 `check`，`prepublishOnly` 按发布顺序
跑完整套。一次改动必须满足的规则在 `CONTRIBUTING.md`（随源码一并公开）；目录结构与新增
工具的规则在 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

## 7. 文档

- [docs/CONFIGURATION.zh-CN.md](docs/CONFIGURATION.zh-CN.md)：每个键、模式矩阵、凭据形态、操作配方与排错。
- [docs/ARCHITECTURE.zh-CN.md](docs/ARCHITECTURE.zh-CN.md)：模块、不变量、bridge 协议与存储路径。
- [docs/DIAGRAMS.zh-CN.md](docs/DIAGRAMS.zh-CN.md)：分层、写入流程、路由、bridge 与其他流程的图。
- [docs/CAPABILITY.zh-CN.md](docs/CAPABILITY.zh-CN.md)：能力矩阵，逐个工具、逐个版本。
- [docs/RELEASE-PROFILE.zh-CN.md](docs/RELEASE-PROFILE.zh-CN.md)：公开发布版启动什么、不提供哪些章节。
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)：目录结构、新增能力、检查项。
- [docs/MARKDOWN-STYLE.md](docs/MARKDOWN-STYLE.md)：每个 Markdown 文件的格式。
- `CONTRIBUTING.md`（随源码一并公开）：环境搭建与一次改动遵循的规则。
- [SECURITY.md](SECURITY.md)：支持的版本、漏洞报告方式、威胁模型。

## 8. 许可证

[PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0)：只
允许非商业用途。个人使用、研究、教学、慈善机构、公共研究机构与政府机构属于允许用途；出售本作品、
把它作为付费产品或服务的一部分分发，或在公司的业务运营中使用，需要另行取得版权持有人的许可。因此
本项目是 source-available，不是 OSI 认可的开源项目，托管平台可能把它标记为非开源许可。全文（含
Required Notice 行）见 [LICENSE](LICENSE)。
