[English](RELEASE-PROFILE.md) · **简体中文**

# 二进制个人试用版

本版本只发布二进制，供个人试用：不给源码、只给二进制，避免被他人拿去作商业用途。发行版只在一处收窄
服务器：`src/index.ts` 交给 `run` 的画像常量。这个常量由构建生成：`npm run build` 写入
`FULL_PROFILE`，`npm run build:personal` 写入 `PERSONAL_PROFILE`。两种构建的入口、`dist/index.js`
与 MCP 配置都是同一个，所以用户看不出区别。仓库里也不会出现两份业务逻辑。

画像是构建事实：它不读配置、不读环境变量、不读命令行参数，任何配置键都无法把它放宽。`loadConfig` 在解析
凭据之前就拒绝不合规的文件，调用闸门决定注册哪些工具，HTTP 客户端在请求发出之前拒绝已关闭的集合。

## 1. 这一版接受什么

| 规则 | 行为 |
| --- | --- |
| `systems` | 可以有任意多项。只加载并连接 `defaultSystem`，其他条目一律忽略，也不会被列出。 |
| `defaultSystem` | 必须指向其中一项，或省略；省略就是第一项。指向不存在的项以 `E_INVALID_ARGUMENT` 拒绝。 |
| `mode` | 只检查正在运行的那一项：`dev`。当它是默认项时，`qas`、`prd`、未写（会归一化成 `prd`）与拼错的模式都以 `E_MODE_FORBIDDEN` 拒绝。 |
| 凭据 | `env:`、`file:` 与 `keychain:` 都可用，见第 4 节。 |

非默认条目在加载时被丢弃，因此它的凭据不会被解析，不会为它开会话，也没有工具能寻址到它。
QAS 与 PRD 系统不在支持范围内，也不允许连接。mode 是声明，不是证明：真正的边界是 SAP 用户的授权。
请使用一个在开发客户端之外没有任何权限的技术用户。

## 2. 关闭的章节

| 章节 | 关闭的入口 | 关闭方式 |
| --- | --- | --- |
| 1.5 包 | `adt_package`（全部动作）、`type=DEVC`、`/sap/bc/adt/packages` | 工具不注册，对象类型与路径拒绝 |
| 6.3 元数据扩展 | `adt_cds action=ddlx_get`、`type=DDLX`、`/sap/bc/adt/ddic/ddlx` | 动作、类型与路径拒绝 |
| 6.4 服务定义 | `adt_cds action=srvd_get`、`type=SRVD`、`/sap/bc/adt/ddic/srvd` | 动作、类型与路径拒绝 |
| 6.5 行为定义 | `adt_cds action=rap_bo_structure_get`、`bdef_validation_check`、`rap_handler_skeleton_create`；`type=BDEF`；`classCategory=behaviorPool` / `behaviorImplementation`；`/sap/bc/adt/bo/behaviordefinitions` | 动作、类型、参数与路径拒绝 |
| 6.6 注解定义 | `adt_ddic action=annotation_definition_get`、`type=DDLA`、`/sap/bc/adt/ddic/ddla` | 动作、类型与路径拒绝 |
| 6.7 服务绑定 | `adt_cds action=srvb_types_list`、`adt_release_service`（全部动作）、`type=SRVB`、`/sap/bc/adt/businessservices` | 工具或动作、类型与路径拒绝 |
| 7.1 增强点 | `adt_enhancement`（全部动作）、`type=ENHS`、`/sap/bc/adt/enhancements` | 工具不注册，类型与路径拒绝 |
| 7.2 增强实现 | `adt_enhancement`（全部动作）、`type=ENHO`、`/sap/bc/adt/enhancements` | 工具不注册，类型与路径拒绝 |
| 8.1 传输请求 | `adt_transport`（全部动作） | 工具不注册 |

### 2.1 为什么

- **1.5 包。** 创建与删除包都是记录传输的写操作，而未释放请求留下的 `TADIR` 行会让包删除卡住。
  个人测试版不管理包生命周期，交给系统中的 SE21 或 SE80。
- **6.3-6.7 RAP 与服务。** DDLX 到 SRVD 到 BDEF 到 SRVB 这条链从 7.54 才存在，普通 ABAP 开发用不到，
  发布绑定还会写系统级的 `IWSG`/`IWOM` 行。核心 CDS 章节 6.1（`DDLS`）与 6.2（`DCLS`）保持可用。
- **7.1-7.2 增强。** 创建与删除 BAdI、隐式增强会改变标准对象的行为，影响面最大、使用面最窄；
  需要时在系统中用 SE18、SE19、SE24 处理。
- **8.1 传输请求。** agent 直接删除或释放请求是最典型的误删入口，释放后不可逆。传输工作属于 SE09/SE10。

### 2.2 保留什么

普通仓库对象的读取、修改、检查与激活；DDIC 对象类型；CDS 数据定义与访问控制；质量（ATC、ABAP Unit、
覆盖率）；运行时诊断；策略允许范围内的数据预览与 SQL；屏幕、CUA 与 SmartForm；仓库搜索与导航。

**8.1 关的是入口，不是写入路径。** 每次保存与删除仍会读
`/sap/bc/adt/cts/transportrequests/<id>`，校验请求归属并把任务号换成父请求号。封掉这个集合会让所有
可传输包的写入都失败。因此写入仍须显式传 `corrNr`；区别是 agent 不能再列举、创建、删除或释放请求。

## 3. 拒绝的形状

| 情形 | 错误码 |
| --- | --- |
| 两个系统，或 `defaultSystem` 不是唯一系统 | `E_INVALID_ARGUMENT` |
| `mode` 不是 `dev` | `E_MODE_FORBIDDEN` |
| 已关闭的工具、动作、对象类型或集合 | `E_CAPABILITY_DISABLED` |

已关闭的工具根本不注册，所以它不在 `tools/list` 里，而不是调用时才失败。已关闭的动作、类型或路径返回
统一错误文档，`details` 里带 `edition` 与 `closedChapters`，且没有任何请求发出。

## 4. Windows、macOS 与 Linux 上的凭据

`keychain:service/account` 不再依赖原生 `.node` 绑定，这是单文件二进制能够成立的前提。每个平台使用
系统自带的能力：

| 平台 | 提供者 | 读取 | 写入 |
| --- | --- | --- | --- |
| Windows | 按用户的 DPAPI | `powershell.exe` + `ProtectedData.Unprotect` | `ProtectedData.Protect`，文件在 `%LOCALAPPDATA%\abap-atlas\secrets` |
| macOS | Keychain | `/usr/bin/security find-generic-password` | `security add-generic-password -U` |
| Linux | libsecret，其次 `pass` | `secret-tool lookup`，其次 `pass show` | `secret-tool store`，其次 `pass insert -m` |

不要把机密写进 shell 历史，改为从 stdin 写入：

```bash
printf '%s' 'the-secret' | abap-atlas secret set keychain:abap-atlas/s4-dev
abap-atlas secret check keychain:abap-atlas/s4-dev
abap-atlas secret delete keychain:abap-atlas/s4-dev
```

`set` 只读 stdin，遇到终端会拒绝；`check` 只报告能否解析，不打印内容。Windows 上提供者是按用户保护的
DPAPI 文件，所以以前通过原生绑定写进 Windows Credential Manager 的条目在试用版里读不到：用
`secret set` 重写一次，或把引用改成 `env:` 或 `file:`。

## 5. 怎么核对一个构建

`abap-atlas doctor` 的第一行就是画像：

```text
edition: personal-trial (binary, default system only, development only) | closed chapters: 1.5, 6.3, 6.4, 6.5, 6.6, 6.7, 7.1, 7.2, 8.1
```

本地构建打印 `edition: full (every configured system) | closed chapters: none`，它的 `tools/list` 带全部
工具。两种构建都运行 `dist/index.js`，所以看画像行就能知道是哪一个：`personal-trial` 还是 `full`。
