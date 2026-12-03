[English](README.md) · **简体中文**

<div align="center">

# abap-atlas

### 让 agent 干 ABAP 的活：读取、修改、检查、激活、测试与传输 ABAP 对象

**不用 Eclipse，不做 GUI 自动化。走 ADT REST API，每次改动都回读验证。**

![MCP tools](https://img.shields.io/badge/MCP_tools-61-blue?style=flat-square)
![ABAP](https://img.shields.io/badge/ABAP-7.50%20to%208.16-0a7aba?style=flat-square)
![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen?style=flat-square)
![License](https://img.shields.io/badge/license-source--available-orange?style=flat-square)

**[快速开始](#2-快速开始) · [能做什么](#3-能做什么) · [不做什么](#4-不做什么) · [安全模型](#5-安全模型) · [文档](#7-文档)**

<code>node dist/index.js doctor</code>

</div>

---

> [!WARNING]
> **二进制个人试用版：只启动 defaultSystem，只连开发机。**
> 本发行包只提供二进制，不含 `src/`、明文 `dist/` 与 source map。它供个人试用：只发布二进制，
> 避免被他人拿去作商业用途。只启动 `defaultSystem`，`systems` 里的其他条目一律忽略（不加载、
> 不连接、不列出）；`defaultSystem` 必须指向开发客户端。
> `mode` 只允许 `dev`；QAS 与 PRD 不在支持范围内，也不允许连接（数据安全，见第 5 节）。
> 1.5 包、6.3-6.7 RAP 与服务、7.1-7.2 增强、8.1 传输请求默认关闭，逐条原因与保留下来的能力见
> [docs/RELEASE-PROFILE.zh-CN.md](docs/RELEASE-PROFILE.zh-CN.md)。关闭的是传输请求的**工具入口**，
> 不是写入能力：写入仍须显式 `corrNr`，服务内部对请求归属的校验照旧。由构建画像决定：
> `npm run build` 写入 `FULL_PROFILE`，`npm run build:personal` 写入 `PERSONAL_PROFILE`；
> 两种构建的入口与 `dist/index.js` 都是同一个。

> [!IMPORTANT]
> 目标系统必须启用 ADT，且配置的用户有权使用 ADT。
> 本服务器是 ADT REST API 的客户端，与 Eclipse ABAP Development Tools 用的是同一套 API，
> 不需要安装 Eclipse。

## 1. 它保证什么

ADT 的状态码不是结论。四条规则贯穿每个工具。

1. **写入由回读证明。** ADT 会对一个还不能用的对象回 `200`，所以写入后会再读一次源码并比较规范化
   哈希，激活后会重读未激活清单，删除后会再问一次对象是否存在。任何不一致都是失败，不是完成。
2. **策略属于系统，不属于进程。** 能力开关、模式、包白名单与对象名白名单按这个顺序判定，任何一层
   都可以拒绝。
3. **没有证据的应答按没有证据报告。** 一个回 `200` 但正文为空、或正文脱离另一个字段就没有意义的
   资源，以 `E_CAPABILITY_MISSING` 作答并点名该资源，绝不计为成功。
4. **能力从 discovery 读。** 每个会话读一次 `/sap/bc/adt/discovery` 并据此校验每条路径。拼错的路径
   以 `E_CAPABILITY_MISSING` 作答并给出最接近的已公布路径，而不是裸的 `404`。

## 2. 快速开始

### 2.1 安装

把发行包里的 `dist` 目录放在一个单独的位置：

```bash
mkdir -p ~/abap-atlas
# 把发行包里的 dist/ 复制过来，目录结构是：
#   ~/abap-atlas/dist/index.js
```

两个版本的入口都是 `dist/index.js`：正常构建是 Node 程序，个人版是一个很小的启动器，拉起同一目录里
的运行时。两种情况的命令完全一致，目录里不含 `src`、不含明文模块、不含 source map。从源码构建的
方法见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

### 2.2 配置

```bash
cp adt-mcp.config.example.jsonc adt-mcp.config.jsonc
```

试用版只启动 `defaultSystem`，且它必须是开发客户端；`systems` 里的其他条目一律忽略。它需要
`endpoint.url`、`endpoint.client`、`endpoint.language`、`auth` 与 `"mode": "dev"`。`auth` 里写的是引用，绝不是明文：
`env:NAME`、`file:/abs/path` 或 `keychain:service/account`。`keychain:` 条目用
`node dist/index.js secret set keychain:service/account` 写入。该文件写有真实主机名，因此已被 gitignore。
每个键的说明在 [docs/CONFIGURATION.zh-CN.md](docs/CONFIGURATION.zh-CN.md)。

### 2.3 验证

```bash
node ./dist/index.js doctor --config ./adt-mcp.config.jsonc
```

`doctor` 先打印画像，然后解析凭据、取 CSRF 令牌、读 discovery，并打印正在运行的系统的策略：

```text
edition: personal-trial (binary, default system only, development only) | closed chapters: 1.5, 6.3, 6.4, 6.5, 6.6, 6.7, 7.1, 7.2, 8.1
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
      "command": "node",
      "args": ["<absolute path>/dist/index.js", "--config", "<absolute path>/adt-mcp.config.jsonc"]
    }
  }
}
```

</details>

<details>
<summary><strong>Claude Code</strong></summary>

```bash
claude mcp add abap-atlas -- node <absolute path>/dist/index.js --config <absolute path>/adt-mcp.config.jsonc
```

</details>

<details>
<summary><strong>任意 stdio 客户端</strong></summary>

```json
{
  "command": "node",
  "args": ["<absolute path>/dist/index.js", "--config", "<absolute path>/adt-mcp.config.jsonc"],
  "env": { "ABAP_S4_DEV_USER": "AGENT", "ABAP_S4_DEV_PASSWORD": "..." }
}
```

</details>

`--system <id>` 设定默认系统并在启动时校验。每个访问系统的工具都要求显式给 `system`：没有工具替
调用方挑系统，所以一次删除或一次激活，针对的总是调用方点名的那个系统。

## 3. 能做什么

工具面是 **61 个工具、164 个 action**。带 `action` 参数的 34 个工具把同一个名词下的多个动词收在
一起。接受 `type` 的工具认 29 个仓库对象键（`adt_navigate action=object_types_list` 打印当前清单），
另加 8 个 ADT 没有资源的对象键：`SHLP`、`DYNP`、`CUAD`、`SSFO`、`SSST`、`TRAN`、`ENHS`、`ENHO`。
这些类型能被建、读、改、删到哪一步随版本不同：[docs/CAPABILITY.zh-CN.md](docs/CAPABILITY.zh-CN.md) 里对应的行写明，
做不到的那一步会在发出请求之前被拒绝。

| 任务 | 工具 |
| --- | --- |
| 查找与读取对象 | `adt_search`、`adt_object_meta`、`adt_object_read`、`adt_object_bundle`、`adt_outline`、`adt_element_info` |
| 搜索源码文本 | `adt_text_search` - 快速搜索列出候选，服务器逐个读取并在本地匹配，给出真实行号 |
| 修改源码 | `adt_object_write`、`adt_object_patch`、`adt_object_create`、`adt_object_delete` - 加锁、写入、回读、比较哈希；删除前备份，删除后确认 |
| 修改类方法 | `adt_class_method` - `list` 看签名，`create` 建声明与桩，`update` 换签名，`delete` 同时移除两者 |
| 检查与激活 | `adt_object_check`、`adt_object_activate`、`adt_inactive_list`、`adt_lock` - 激活以未激活清单为准 |
| 系统事实 | `adt_system_facts` - 版本、组件、客户端、用户、服务器、包设置、重入票据 |
| 质量 | `adt_atc`、`adt_quality`、`adt_format` - ATC 发现项带位置、优先级与快速修正类别；`unit_run` 给断言文本与源码行 |
| 传输 | `adt_transport` - `list`、`get`、`create`、`diff`、`arm`、`check`、`release`、`delete` |
| 数据 | `adt_data_preview`、`adt_data_sql` - 表或视图的前几行；一条只读 `SELECT` |
| 诊断 | `adt_dump`、`adt_application_log`、`adt_trace`、`adt_crosstrace`、`adt_sql_monitor`、`adt_logpoint` |
| 屏幕与事务码 | `adt_screen`、`adt_gui_status`、`adt_gui_title`、`adt_transaction` - dynpro、CUA 状态与标题、事务码 |
| 字典与 CDS | `adt_ddic`、`adt_cds`、`adt_release_service`、`adt_bopf` |
| ABAP Cloud | `adt_cloud` - 就绪性判定与逐项原因，以及对象的 API 发布契约 |
| SmartForms | `adt_smartform` - 打印函数模块、表单与样式的 Form Builder XML，在 `$TMP` 里保存与激活 |
| 其它 | `adt_call`、`adt_repository`、`adt_any_object`、`adt_validate_name`、`adt_catalog_search` |

哪个 action 属于哪个工具、每个版本答了什么，见 [docs/CAPABILITY.zh-CN.md](docs/CAPABILITY.zh-CN.md)。

## 4. 不做什么

| 不提供 | 原因 |
| --- | --- |
| 交互式调试器 | 它是有状态会话，工具调用留不住；在共用的客户端上设断点会停住别人的工作 |
| 执行任意 ABAP | ABAP 没有沙箱，包白名单约束不了代码在运行期做什么 |
| 应用 ATC 快速修正 | 提案在 Eclipse 工作区的重构里算出来，无头服务器没有这样的工作区 |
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
npm run check      # 类型检查 src/、test/、scripts/ 与 gates/
npm test           # 离线单测，不需要 SAP 系统
npm run gates      # lang、naming、abap、arch、coverage、unused、surface、md
npm run doctor     # 连每个已配置的系统并打印其策略
```

`npm run gates` 跑全部静态检查，`npm run verify` 再加上 `check` 与 `test`，`prepublishOnly` 按发布顺序
跑完整套。一次改动必须满足的规则在 `CONTRIBUTING.md`（随源码一并公开）；目录结构与新增
工具的规则在 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

## 7. 文档

- [docs/CONFIGURATION.zh-CN.md](docs/CONFIGURATION.zh-CN.md)：每个键、模式矩阵、凭据形态、操作配方与排错。
- [docs/CAPABILITY.zh-CN.md](docs/CAPABILITY.zh-CN.md)：每项能力的稳定标识符、对象类型、工具与 action，以及各版本的
  实测结论。
- [docs/ARCHITECTURE.zh-CN.md](docs/ARCHITECTURE.zh-CN.md)：模块、不变量、bridge 协议与存储路径。
- [docs/DIAGRAMS.zh-CN.md](docs/DIAGRAMS.zh-CN.md)：分层、写入流程、路由、bridge 与其他流程的图。
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)：目录结构、新增工具、测试规则。
- [docs/MARKDOWN-STYLE.md](docs/MARKDOWN-STYLE.md)：每个 Markdown 文件的格式。
- `CONTRIBUTING.md`（暂未发布）：环境搭建、测试、一次改动遵循的规则。
- [SECURITY.md](SECURITY.md)：支持的版本、漏洞报告方式、威胁模型。

## 8. 许可证

Apache License 2.0 附加一条约定：允许使用、评估、教学与非商业研究，也允许在公司内部使用；出售本
作品，或把它作为付费产品或服务的一部分分发，需要另行取得许可。因此本项目是 source-available，而
不是 OSI 认可的开源项目，托管平台可能把它标记为自定义许可。全文见
[LICENSE](LICENSE)。
