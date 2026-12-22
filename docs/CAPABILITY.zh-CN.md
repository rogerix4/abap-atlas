[English](CAPABILITY.md) · **简体中文**

# 能力清单

本文档是 abap-atlas 的能力清单：逐项说明每项能力的作用对象、提供该能力的工具，以及它在 ABAP 7.50 与
8.16 上的实测结果。

下面整份清单都在随包发布的这一份构建里。

各章按官方功能域划分，一章对应 `adt_catalog_search` 的一个 `group`；章内再按对象分节，同一对象的全部
能力记录在同一节里。

## 0. 文档约定

### 0.1 标识符

每项能力分配唯一标识符，由一个大写字母和一个章内序号组成：字母是所在章的字母，序号是章内的位置，
因此 `C7` 是 C 组的第七项能力，第十项写作 `C10`。

- 编号按章排布：每一章用下一个字母，自 `1` 连续编到底，序号不封顶（`C10`、`C11` 照常）。同一字母内
  不留空号；重复的标识符与不属 `<字母><数字>` 形式的标识符由文档闸门拒绝。
- 标识符是引用键：评审、问题与拉取请求引用 `H1` 这样的标识符来指向一行。章节内容变动导致行序改变
  时，编号随之重排，引用处同一次编辑内一起改掉，不保留旧号。
- 一项能力占一行。同一能力的对象类型各有独立资源与行为时，每个类型各占一行：`E1` 与 `E3` 分别是表
  与结构。

### 0.2 层

| 值 | 含义 |
| --- | --- |
| `ADT` | 经 HTTP 调用 SAP 的 ADT REST 集合，路径与媒体类型由该系统的 discovery 文档给出 |
| `MCP` | 本服务器自己实现的一层：工具经 `tools/list`（核心集）与 `adt_help` 暴露、由 `tools/call` 与 `adt_invoke` 执行。concise 答复在 `content[].text` 给出自包含摘要，并在完整 JSON 文档不超过 16,000 字节时于 `structuredContent` 附上；读工具接受 `responseFormat: concise|detailed`，`detailed`（写工具的默认）把完整文档放进 `content[].text`；另注册资源模板（discovery、对象文档、源码、大纲）与提示模板（评审、按需求实现、解释） |
| `Bridge` | 位于 `$TMP` 函数组 `ZBC_ATLAS_BRIDGE` 的 ABAP 代码，经 `/sap/bc/soap/rfc` 调用，用来做 ADT 没有提供资源的事。只有 `Bridge` 的行表示这项能力在所有版本都没有 ADT 资源（dynpro、CUA、SmartForm、事务码），版本格按此写 `ADT ➖ / Bridge ✅`。bridge 创建像 SE11 保存那样维护对象目录：缺行时经 `TR_TADIR_INTERFACE` 补一次 `TADIR` 行；bridge 删除按 SE11 删除的语义处置该行（本地包删行，记录变更的包置 `DELFLAG = 'X'`）。两次调用都不在答复里放消息 |
| `ADT+MCP` | 由两层协同完成：ADT 执行操作，服务器补充校验、投影或策略 |
| `ADT+Bridge` | 该能力在公布了资源的版本走 ADT，在没有资源的版本走 bridge，因此一行跨两层，版本格说明当次是哪一层作答 |

### 0.3 列

| 列 | 内容 |
| --- | --- |
| `ID` | 0.1 定义的稳定标识符 |
| `集合` | 该行实际到的 ADT 集合（`activation`、`cts/transportrequests`、`enhancements/enhsxs` 等，写在该层代码里的原字面量）；不是 ADT 资源的行写实现它的模块（`core/policy`、`sap/http`、`features/bridge/dispatch`）；`{objectType}` 表示随对象类型变化的部分；该版本确实没有 ADT 集合时为 `-`（E8 在两个版本都没有搜索帮助集合） |
| `能力` | 该行实现的功能，写成「功能名（类型键）」，例如“表（`TABL/DT`）”。操作不在这里罗列：哪些动作可用由项目符号与版本格表达 |
| `层` | 实现该能力的层，定义见 0.2 |
| `7.50`、`8.16` | 该版本上的操作，每行一个，标记见 0.4 |
| 项目符号 | 表下的条目写明工具、它的 action 与备注：能干什么、用哪些参数、产出什么；被拒时写 T100 身份（如 `SADT_RESOURCE 001`）与触发条件。不写测量过程、不写实现：不出现函数模块名、类名、内部表名与源码行号 |

能力的底层资源不单列一列。ADT 路径在调用时从 discovery 文档读取，bridge 操作由 `adt_catalog_search`
命名；`adt_system_capabilities` 列出某个系统对外声明的资源。

族工具（一个工具带多个 `action`）的入参按 action 分述：合并后的 schema 把每个字段都设为可选，否则
一个 action 需要的字段会变成其它 action 的义务；每个 action 自己的必输字段以 `actionArguments`
写在工具旁边（schema 里一份，`adt_help tool=<名>` 每个 action 一行），因此模型在调用前就能读到要传
什么。同一件事的两种键名（`name` 与 `packageName`）由处理函数作答，指出实际读的是哪一个。schema 顶层
不写 JSON Schema 组合关键字：客户端会在模型看到工具之前删掉顶层的 `anyOf`、`oneOf`、`allOf`、
`not`、`if`、`then`、`else`，写在那里的规则传不到调用方。规则写在它被读到也强被执行的地方：依赖
取值的必填写在工具描述里（`packageName`，容器型对象给 `group`；包不是 `$TMP` 时给
`transportRequest`；行区间或 `find`），工具级条件随目录与 `adt_help` 的 rule 一起给出，缺字段由参数
校验或处理函数拒绝并点名。

这条约定覆盖全部带 `action` 的工具：`adt_codeintel` 的四个动作都要求 `type`+`name`+`line`+`column`，
`adt_versions` 的 `content_get`/`diff_get` 要求 `version`，`adt_aff` 的 `files_list`/`read` 要求 `type`。
唯一无法用这套结构表达的是 `adt_aff` 的 `specification_get`：它允许用 `path` 代替 `type`，因此由处理
函数自己给出提示。

action 名统一写成「实体 + 动词」，动词在最后：
`<entity>[_<part>]_<get|list|create|update|save|set|delete|run|check|apply|read|publish|unpublish>`，
例如 `lock_object_get`、`message_class_save`、`table_settings_get`。工具本身已经点明实体时
（`adt_package`、`adt_workspace`）直接用动词：`list`、`get`、`create`、`delete`。同一个动作在所有工具里
只用一个动词，不再出现 `dtel_info` 这类只有名词、或 `show_diff` 这类动词在前的名字。

全部工具的入参对象都是**严格**的：未声明的键在进入处理函数之前被拒绝并点名，不会被静默丢弃。这一条
同样适用于嵌套记录：`objects[]`、`fields[]`、`functions[]`、`helpParameters[]`、`messages[]` 里的条目也是
严格对象，把 `length` 写成 `lenght` 会被拒绝后点名。答复在拒绝时给出定位所需的事实（锁持有人、最接近
的列名、父请求状态）；口径见第 14 章。

### 0.4 标记

| 标记 | 含义 |
| ---- | ---- |
| ✅ | 调用成功，应答与能力承诺一致 |
| ➖ | 调用已发出且未成功：该版本不提供该资源，或本部署把它关掉了（开关关闭、权限不足、系统禁止执行、只能由 SAP GUI 完成）。原因写在项目符号里 |

版本格的写法：

| 写法 | 读作 |
| --- | --- |
| `读取 ADT ✅` | ADT 原生可用；bridge 不参与，因而不写 |
| `读取 ADT ✅ / Bridge ✅` | 两层都能做同一件事，同一行里的不同操作各走一层 |
| `读取 ADT ➖ / Bridge ✅` | ADT 不支持，由 bridge 完成 |
| `读取 ADT ➖ / Bridge ➖` | 两层都不可用（真缺口） |
| `读取 MCP ✅` | 服务器自身实现，与 ADT/bridge 无关 |

- 一格内每个操作占一行：同一格里的操作之间用 `<br>` 分隔，渲染出来就是多行，列本身右对齐，每行以
  操作开头，再按层给结论。
- 只有该次实测到的层才写；`ADT ➖ / Bridge ✅` 表示 ADT 不支持、由 bridge 完成，ADT 覆盖后只把那一行
  改成 `ADT ✅`，行与操作名不动。

### 0.5 章节与 `group` 的对应

`adt_catalog_search` 与本文档使用同一套官方功能域：一章对应一个 `group`，章节按依赖方向排（先平台与
治理，再对象域，最后运行时与桥接）。一行同时用到别的功能域的工具时（例如建表要经 `adt_object_create`），
该行仍留在它所属的对象章节里，下表因此会给这些 `group` 列出多个章节。

| `group` | 章节 |
| ------- | ---- |
| `platform` | 1, 2, 3, 4, 5, 6 |
| `lifecycle` | 2, 5, 12 |
| `repository` | 3 |
| `source` | 3, 4, 9 |
| `ddic` | 2, 5, 6 |
| `cds` | 6 |
| `enhancement` | 7 |
| `transport` | 1, 8 |
| `quality` | 9 |
| `runtime` | 10 |
| `data` | 1, 11 |
| `bridge` | 12 |
| `cloud` | 13 |

## 1. 平台与治理

### 1.1 服务器表面

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| A1 | `core/config` | 服务器配置 | MCP | 读取 ADT ✅ | 读取 ADT ✅ |
| A2 | `discovery` | 系统 ADT 能力（discovery） | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| A3 | `core/systems` | 会话状态 | MCP | 读取 ADT ✅<br>重置 ADT ✅ | 读取 ADT ✅<br>重置 ADT ✅ |
| A4 | `sap/http` | 任意集合调用 | ADT | 读取 ADT ✅<br>拒绝 ADT ✅ | 读取 ADT ✅<br>拒绝 ADT ✅ |
| A5 | `sap/http` | 请求日志 | MCP | 读取 ADT ✅ | 读取 ADT ✅ |
| A6 | `mcp/catalog-data` | 能力目录检索 | MCP | 读取 ADT ✅ | 读取 ADT ✅ |
| A7 | `discovery` | 服务器自省 | MCP | 读取 ADT ✅<br>清理 ADT ✅ | 读取 ADT ✅<br>清理 ADT ✅ |
| A8 | `system/components` | 系统环境 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| A9 | `system/components` | 运行时与安全事实 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **A1**（`adt_system_list`）：不传 `system` 时只答 `systemIds`（本进程启动/可用的系统 id 数组）和一句要求传入 id 的提示；传入 `system` 后答公共默认（`startSystems`/`primarySystem`、`policy`、`server`、`http`、`cache`、`exclude`）与该系统的端点、模式及合并后的策略。凭据不回显，主机名脱敏为 `<host>`。
- **A2**（`adt_system_capabilities`）：`filter` 按路径子串裁剪（不区分大小写，也搜模板关系）；`withTemplates` 附带 URI 模板与参数名，模板里的 `*` 按 RFC 6570 报为 `explode`，不是必填；同一路径声明两次合并为一行，后一条的标题/分类进 `variants`；模板与关系去尾空格；默认页 100，结果缓存 10 分钟；`maxResults`/`offset` 越界或 `withTemplates` 非布尔会点名参数拒绝。
- **A3**（`adt_system_info`, `adt_session_reset`）：`adt_system_info` 不连系统，报 `opened`、`cookies`（仅名称）、`csrf`、`csrfSource`、`blocked`、`cooldownMs`、`reachable`（上一次交换是否到达系统）与 `lastFailure`；`locks` 为 `[]`，因为每次写入都在同一次调用内加锁并解锁；未打开的系统只答 `opened:false`、`reachable:null`、`locks:[]` 加一句说明。`adt_session_reset` 丢弃 Cookie 与令牌缓存并回显 `dropped`，再取新令牌；这次取令牌也会出现在 `adt_http_log` 里。
- **A4**（`adt_call`）：按 `path` 与 `query` 调已公布的集合，`accept`、`maxBytes`、`raw` 控制解析；未公布的路径在发出前以 `E_NOT_ADVERTISED` 拒绝，答本系统 ABAP 版本与同类已公布路径；正文按媒体类型给 JSON、树或片段。
- **A5**（`adt_http_log`）：最近 5000 条交换，每条给 `seq`、方法、路径与查询、状态、耗时、字节数；`maxResults` 与 `offset` 分页，正文只留前 512 个字符，解析不了的给文本片段。
- **A6**（`adt_catalog_search`）：按 `query`、`group`、`kind` 过滤，按词而非子串匹配（`atc` 命中 `adt_atc` 及其 action），`offset` 与 `maxResults` 分页，每条给 `support` 状态。折叠工具的行走 `callWith: "adt_invoke"`；已列出的工具不带这一项，因为它的名字调用者本来就有。
- **A7**（`adt_manage` `action=object_types_list`, `action=discovery_raw_get`, `action=cache_clear`, `action=feature_probe`）：`object_types_list` 给本服务器注册表（与系统版本无关，无源码的类型答 `source: null`）、`discovery_raw_get`（必输 `maxBytes`，`offset` 读中段）、`cache_clear`、`feature_probe`（必输 `maxResults`，过滤器不区分大小写）。
- **A8**（`adt_system_facts` `action=information_get`, `action=components_list`, `action=clients_list`, `action=users_list`, `action=servers_list`）：`information_get`、`components_list`、`clients_list`、`users_list`、`servers_list` 五个动作；`filter` 过滤，`offset` 与 `maxResults` 分页，`total` 给总数。
- **A9**（`adt_system_facts` `action=package_settings_get`, `action=reentrancy_ticket_get`, `action=abap_release_get`）：`package_settings_get` 给系统级的检查设置（`showPackageCheckErrors`、`ignoreReleasedObjects`；没有包选择参数）；`reentrancy_ticket_get` 给本连接票据的长度与脱敏值；`abap_release_get` 给 ABAP 版本与 `SAP_BASIS` 支持包。

### 1.2 会话与传输

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| A10 | `core/auth` | 口令认证 | MCP | 认证 ADT ✅ | 认证 ADT ✅ |
| A11 | `core/auth` | OAuth2 与 bearer 认证 | MCP | 认证 ADT ✅ | 认证 ADT ✅ |
| A12 | `core/auth` | JWT 转发 | MCP | 认证 ADT ✅ | 认证 ADT ✅ |
| A13 | `sap/session` | Cookie 与 CSRF 维护 | ADT | 认证 ADT ✅ | 认证 ADT ✅ |
| A14 | `sap/http` | 超时、重试与限流 | MCP | 防护 ADT ✅ | 防护 ADT ✅ |
| A15 | `core/http-server` | 入站校验与 CORS | MCP | 防护 ADT ✅ | 防护 ADT ✅ |
| A16 | `core/http-server` | MCP 传输 | MCP | 运行 ADT ✅ | 运行 ADT ✅ |

- **A10**：`auth.type=basic` 时，凭据经 `adt_auth_login` 或 `abap-atlas secret set` 存入纯 Rust 加密文件存储；配置文件里写明文会在加载时被拒绝。写请求自动带 `X-CSRF-Token`；Cookie 名与令牌值都不回显。任何访问系统的工具都在发请求**之前**先查存储。没有可用记录时，它按系统打开一个登录表单并等到表单关闭；页面打不开则答 `E_AUTH` 并给出地址。这期间到达的第二个调用复用同一个表单。等待中的调用按表单的结果作答：提交成功就执行这次调用；按 **Cancel** 立即答 `cancelled, so nothing was sent`；存储拒绝写入时转达存储的原话；窗口无人操作而关闭时答“表单关闭但没有登录”。表单写入的记录名在页面和每条消息里都以 `<SID>_<CLIENT>_<USERNAME>` 显示。`adt_auth_login` 本身不受这道检查限制；不访问系统的工具（`adt_system_list`、`adt_system_info`、`adt_http_log`、`adt_manage`、`adt_navigate`、`adt_catalog_search`）同样不受限制。
- **A11**：`auth.type=oauth2` 执行客户端凭据授权，令牌在过期前刷新；`auth.type=bearer` 把令牌原样作为 `Authorization: Bearer` 发送。两者都是出站授权，与传输方式无关，stdio 与 HTTP 都适用；`basic` 系统不经过这条路径。
- **A12**：默认关闭。启用需要四项：`server.forwardBearer=true`、HTTP 传输、一个入站 JWT 签发方（`server.auth.mode=jwt` 与 `jwksUrl`，可选 `issuer`、`audience`、`requiredScopes`），以及一个用于兑换令牌的 SAP OAuth 客户端。开启后每个调用方拿到自己的 `Atlas`，Cookie、CSRF 与锁互不共用。
- **A13**：会话按系统维护：Cookie 与 CSRF 令牌在调用之间保留，两种会话类型各持一枚令牌。`adt_session_reset` 先拍快照再重置，回显 `dropped` 中被丢弃的 Cookie 名与令牌缓存，随后立即重新取令牌；尚未建立会话时 `dropped` 为空。令牌被拒时先刷新一次再重试。
- **A14**：每个系统一个令牌桶（`http.rateLimit` 或该系统自己的 `limits`），超过并发上限时其余请求排队；传输失败按 `http.retries` 重试，`429` 按其 `Retry-After`（秒数与 HTTP 日期两种写法）暂停令牌桶再放行。**传输请求号在这里统一兜底，对所有模块生效**：`corrNr` 去空白、转大写、按 `TRKORR` 截 20 位；组织器答为**任务**的号，上线前换成它的父请求号（带着任务号保存会被拒 `CTS_WBO_API 020`）；保存或删除被拒且答复点名“已记在请求 R”时，用 `R` 重发一次，那是唯一能承载这个对象的号。`POST` 永不重发：被拒的创建还没有东西可记，重发会建出第二个对象。能不能写进**别人的**请求是人来定的：对象类工具在拿到 `confirmForeignRequest: true` 之前以 `E_TRANSPORT_CONSENT` 拒（点名属主与两条出路）。
- **A15**：`auth.mode` 为 `apiKey`/`jwt` 时校验入站凭据（缺失 401、不符 403），`cors.allowedOrigins` 校验 `Origin`（不符 403）；401 带 `WWW-Authenticate: Bearer realm="abap-atlas", resource_metadata="<origin>/.well-known/oauth-protected-resource"`，该地址返回 RFC 9728 元数据（resource 为 `${origin}/mcp`、Bearer header、配置 jwt 时带 authorization_servers/scopes；`apiKey` 是非标准方案，客户端需知请求头名）。答复带 `nosniff`、`X-Frame-Options: DENY` 与 CSP；`auth.mode=none` 时另查 `Host`（仅 loopback）。
- **A16**：stdio 承载工具调用；`--http` 时 `/health` 供探活，`/mcp` 可完成 initialize（SSE）。`transport=http` 且 `auth.mode=none` 时只允许绑定 loopback，其它 `server.host` 在加载配置时即被拒绝。

### 1.3 策略与治理

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| A17 | `core/features` | 能力开关 | MCP | 防护 ADT ✅ | 防护 ADT ✅ |
| A18 | `core/policy` | 部署模式限制 | MCP | 防护 ADT ✅ | 防护 ADT ✅ |
| A19 | `core/policy` | 可写包与对象名白名单 | MCP | 防护 ADT ✅ | 防护 ADT ✅ |
| A20 | `core/policy` | SQL 关键字白名单 | MCP | 校验 ADT ✅ | 校验 ADT ✅ |
| A21 | `cts/transportrequests` | 传输绑定 | MCP | 防护 ADT ✅ | 防护 ADT ✅ |
| A22 | `core/workspace` | 写入审计与撤销 | MCP | 读取 ADT ✅<br>修改 ADT ✅ | 读取 ADT ✅<br>修改 ADT ✅ |
| A23 | `core/workspace` | 源码基线 | MCP | 创建 ADT ✅<br>读取 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>删除 ADT ✅ |
| A24 | `domain/journal` | 本地审计台账与备份 | MCP | 修改 ADT ✅<br>删除 ADT ✅ | 修改 ADT ✅<br>删除 ADT ✅ |
| A25 | `mcp/shared` | 应答格式与日志 | MCP | 读取 ADT ✅ | 读取 ADT ✅ |
| A26 | `mcp/surface` | 读写拆分工具 | MCP | 读取 ADT ✅ | 读取 ADT ✅ |
| A27 | `mcp/protocol` | 协议版本与脱敏预览 | MCP | 读取 ADT ✅ | 读取 ADT ✅ |

- **A17**：五个开关决定这台服务器能做什么：`read`（读对象与源码）、`write`（含传输与 ATC 修复）、`activate`（可以只激活不写）、`data_preview`（看业务数据）、`sql`（自由式 SQL；能写什么由 `sqlKeywords` 决定）。没配 `policy` 的系统默认：读与 SQL 开，写、激活、数据预览关。缺哪个开关就报哪个，拒绝发生在连上 SAP 之前。
- **A18**：在能力开关之上再按系统模式限一层：`dev` 读、写、激活、数据预览与 SQL 全开；`qas` 放开读、数据预览、激活与 SQL，写始终关闭；`prd` 只允许读与数据预览。开关先于模式判定：`adt_system_list` 回显配置里的开关，模式限制在调用时生效。
- **A19**：`writePackages` 按通配符限制对象所在的包，`writeObjects` 限制对象名，两者独立生效，包名无法确定时同样拒绝。越界分别报 `E_PACKAGE_FORBIDDEN` 与 `E_OBJECT_FORBIDDEN`，`details.gate` 指明是哪一道；读与激活不受这两个列表限制。
- **A20**（`adt_data_sql`）：只放行一条读取语句：拒绝 `;`、非 `SELECT`/`WITH` 开头、`policy.sqlKeywords` 未启用的写动词与表别名，`details.rule` 指出是哪条规则。只在可证时改写：粘贴的 Open SQL 形状、括号、以及字典能对应或必须去掉的 select list 列名；系统原话随拒绝一起返回。拒绝还会点名该系统单行 255 字符的上限与实体的列名，带上句子背后的 SAP 身份（`[MSGID msgno]`）；权限类拒绝（`ADT_DATAPREVIEW_MSG 019`）会提示申请 `S_TABU_NAM`/`S_TABU_DIS`，而不是让你改语句。
- **A21**（`adt_transport` `action=arm`, `action=check`, `action=create`）：`action=arm` 把对象与请求绑定 `ttlSeconds`（30-3600，默认 300），窗口内的写删自动带该请求；`action=check` 给 `needsRequest` 与 `packageOfObject`；`action=create` 可带 `type`/`name` 先查重，`force: true` 才为已记录的对象再建请求。包记录更改而未给请求时答 `E_TRANSPORT_REQUIRED`；给了别的请求号答 `E_TRANSPORT_LOCKED` 并点名该对象已有的请求。
- **A22**（`adt_edit_review` `action=list`, `action=keep`, `action=undo`, `action=diff_get`）：每次经 `adt_object_write` 的写入先记下被替换掉的源码，记录按系统存放，`id` 带系统、类型、名字与时间戳。`list` 列出记录与处理状态；`diff_get` 把记录里的旧源码与对象当前工作区逐行比对；`undo` 写回旧源码并默认 `activate: true`，`activate: false` 只写草稿；`keep` 只标记、不改对象。
- **A23**（`adt_workspace` `action=pin`, `action=status_get`, `action=diff_get`, `action=list`, `action=drop`）：`pin` 存活动源码快照，`status_get` 比当前工作区给 `changed`，`diff_get` 给逐行片段，`list`/`drop` 管本地快照；只差空行或排版时 `changed: false`。
- **A24**（`adt_object_delete` 写备份；每个会改动的工具都追加一条记录）：每个改动类调用向本地 JSONL 台账追加一条（会话、系统、操作者、工具、结果、对象、脱敏参数），源码不入账只记 `{omitted, bytes}`；删除前另存 AFF 备份。备份是扁平的；旧的备份树迁移一次，文件移入扁平仓库，空掉的旧树删除。`backup.status` 说明副本里有什么：`complete`（对象文档与其源码分段）、`dictionary`（该版本对这种类型不提供文档，例如 7.50 的域；副本是字典路由删除时用的 `DICTIONARY.READ` 定义）、`absent`（两处都没答出定义，没有可拷的内容）、`skipped` 或 `error`。
- **A25**：`server.output.format` 决定应答文本的呈现方式：`md` 渲染为 markdown，`json` 就是 pretty JSON；concise 应答在 `content[].text` 给精简自包含摘要，并在完整 JSON 文档不超过 16,000 字节时于 `structuredContent` 附带；读工具接受 `responseFormat: concise|detailed`（默认 concise），`detailed`（写工具的默认）把完整文档放进 `content[].text` 且不再附带 `structuredContent`；`server.output.maxBytes`（默认 96000）限制单条答复并带 `truncated` 与 `nextAction`；工具不接受 `format`；`server.logLevel` 决定日志行。拒绝时若答复带结构化明细（错误信封的 `details`），同一信封也会放进 `structuredContent`，因此点名缺失列、可用列或实体自身列的报错无需解析文本即可机读。
- **A26**（读写拆分）：混合读写的工具把只读 action 留在原名下，写/删 action 放进 `<tool>_write` / `<tool>_delete` 拆分工具（例如 `adt_package` 读 + `adt_package_write` 建 + `adt_package_delete` 删；DDIC/CDS/增强同理）。拆分 schema 收窄 `action.enum` 并继承按这些 action 过滤后的基工具 `actionArguments`，读工具 schema 不声明写参数；向基工具发送写 action 会以 `E_ARGUMENTS` 拒绝并列出只读 action，该 action 自己的目录行在拆分工具下。基工具 handler 内部仍接受完整 action 集以保持兼容。
- **A27**（协议与可观测性）：服务器目标为 MCP **2025-06-18**（回退 2025-03-26/2024-11-05），不声明后续版本的每请求 `_meta`、`resultType`、`ttlMs`、`cacheScope`；无列表通知，故三个 `listChanged` 均为 false。`adt_http_log` 的 body 预览在裁剪前按 key/pattern 脱敏（password/secret/token/CSRF/authorization/client secret/bearer 值与 loopback `/auth/` 签名 token）。`content[].text` 不暴露明文登录 token，完整 URL 只留在受控结构化字段，供浏览器路径使用；无法开浏览器时自动化必须使用 `abap-atlas secret set`（风险与限制已记录）。

### 1.4 没有删除服务时的删除

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| A28 | `deletion/delete` | 无删除服务时的字典对象移除 | ADT | 删除 ADT ✅ | 删除 ADT ✅ |

- **A28**（`adt_object_delete`）：先备份再删，删除后确认 404；有删除服务的版本走删除服务，没有的经字典删除。回答把三件事分开：`deleted`（本次调用确实存了一条删除）、`gone`（对象已经不在了）、`residual`（系统还留着的账面痕迹，例如 `inactive-list entry`）。对象是否还在由多个证人判断，不只看对象文档：文档答 404 而源码仍可读的对象**仍然存在**；8.16 实测，只查文档会把这个程序报成已删。类与接口只用源码确认：类文档对已删对象会抛出未捕获的 `CLASS_NOT_EXISTING`，每次这样的读都会在系统里留下一条短转储。依赖拒绝时给 `E_DEPENDENCY` 与 `dependents`（由 where-used 列出并按消费方优先排序）；`cascade: true` 按该顺序代删后再删目标，有界（每个对象最多 10 个依赖、最多 3 层），每个依赖走同一套包/请求/校验规则。

### 1.5 包（DEVC/K）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| A29 | `packages` | 包（`DEVC/K`）元数据 | ADT+Bridge | 读取 ADT ➖ / Bridge ✅ | 读取 ADT ✅ |
| A30 | `packages` | 包（`DEVC/K`）约定与创建约束 | ADT+Bridge | 读取 ADT ➖ / Bridge ✅<br>校验 ADT ➖<br>翻译相关性 ADT ➖ | 读取 ADT ✅<br>校验 ADT ✅<br>翻译相关性 ADT ✅ |
| A31 | `packages/validation` | 包（`DEVC/K`）创建检查，不写入 | ADT+Bridge | 检查 ADT ➖ / Bridge ✅ | 检查 ADT ✅ |
| A32 | `packages` | 在传输请求中创建包（`DEVC/K`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>删除 ADT ✅ |
| A33 | `packages` | 包（`DEVC/K`）子项与包树 | ADT+Bridge | 读取 ADT ✅ | 读取 ADT ✅ |
| A34 | `packages` | 包设置（`DEVC/K`） | ADT | 读取 ADT ✅<br>修改 ADT ✅ | 读取 ADT ✅<br>修改 ADT ✅ |
| A35 | `packages` | 包接口与使用访问检查（`DEVC/K`） | ADT | 读取 ADT ✅<br>检查 ADT ✅<br>创建 ADT ✅ | 读取 ADT ✅<br>检查 ADT ✅<br>创建 ADT ✅ |

- **A29**（`adt_package` `action=get`）：`get` 给类型、软件组件、传输层与上层包；8.16 另带 `owner`、`packageType`、`isEncapsulated`、`recordChanges`，7.50 另带 `responsible` 与 `objectExists`。`$TMP` 答 `LOCAL`、`recordChanges: false`。7.50 的读取由 bridge 经 in-system API 提供，bridge 关闭时答 `E_CAPABILITY_DISABLED`（`service-inactive`）。【7.50 依据】无资源：7.50 的 discovery 未声明 `packages`
- **A30**（`adt_package` `action=conventions_get`, `action=constraints_get`）：`conventions_get` 归纳 `Z*` 包用的软件组件与传输层，`constraints_get` 给创建时的名称与组件约束。8.16 的 `packages` 集合用 templateLink 公布五个 value help（`transportlayers`、`softwarecomponents`、`applicationcomponents`、`translationrelevances`、`abaplanguageversions`），`conventions_get` 直接读它们；`translation_relevances_list` 用正数 `maxItemCount=1000` 查询（8.16 实测：`maxItemCount=-1` 返回 HTML 500，正数返回 5 个条目）；`constraints_get` 同样走 ADT；7.50 既无 `packages` 集合也无任何 templateLink，`conventions_get` 记 ➖、由 bridge 经 in-system API 提供，`constraints_get` 答 `E_UNSUPPORTED`。【7.50 依据】无资源：7.50 的 discovery 未声明 `packages`
- **A31**（`adt_package` `action=check`）：创建前的检查，不写入任何东西。7.50 不提供 `/sap/bc/adt/packages`，检查改由 bridge 交给包 API：`CREATE_NEW_PACKAGE` 在 `SAVE_GENERIC` 之前不落库，规则与创建完全相同，答 `usable` 与拒绝原因（已存在、层无效、组件缺失等），实测通过后同名包仍不存在；8.16 接受 `HOME/ZDEV` 中的名称，答 `SEVERITY=OK`，并把推导出来的每一项写进 `defaults`（软件组件取房内约定、`recordChanges` 取 `$constraints` 中不可编辑的值、层取调用方给的）。【7.50 依据】无资源：7.50 的 discovery 未声明 `packages/validation`
- **A32**（`adt_package` `action=create`, `action=delete`）：`create` 在 `transportLayer` 指定的层建包（8.16 经 ADT、7.50 经包 API），`delete` 删并确认消失。**记不记录变更由 client 的 `$constraints` 定**：`HOME` 这类软件组件层是 `changeRecording: true` 且不可编辑，`Z` 包必然记录；`LOCAL` 是 `false` 且不可编辑，但其包名必须以 `$` 或 `TEST` 开头（`TR414`），落在 `policy.writePackages`（`Z*`/`Y*`/`$TMP`）之外，因此这套策略下拿不到非记录包；不服务 `$constraints` 的发布对任何包都答 `cancelled_in_corr`，因此该标志按 true 处理，并在**发送前**拒绝，答复写明依据。`create` 的结果以读回为准：`pak:superPackage` 不被采纳（读回为空，父包由请求路由给出），`verified` 与读回字段才是答案。创建前会问一次校验资源，答复只按两件事判：`SEVERITY` 是结论，身份是 SAP 追加在短文本后面的 `(消息类 消息号)` token（8.16 实测：`软件组件 BASIS 不存在 (TR460)`）。校验拒绝则停止创建，除非其身份是已知误报 `TR 414`（`Package &1 does not exist`，恰好是创建前的状态）；校验拒了而创建仍然发出时，应答带 `preCheck`。token 周围的字句一概不读，它们按登录语言本地化。**删包时「树是空的」不等于可删**：在未释放的请求里删掉的对象会留下 `TADIR` 行（`DELFLAG='X'`，`DEVCLASS` 仍指向该包）。系统据此判为「仍然包含开发对象」并以 400 拒绝，因此须先释放该请求再删包，或先把该行扫掉。`delete` 因此先读包的目录行：只要还有一行不属于包自身，调用就答 `E_POLICY`，点名这些行（以及哪些已被删除标记），什么都不发，`nextAction` 指向 `adt_tadir_sweep`（一次一种 `objectType`，先 `dryRun`）；被未释放请求持有的行要等该请求释放（`TR 022`）。7.50 的建删由 bridge 经 in-system API 提供；8.16 的建与删都走 ADT：`create` 交出 `ZDEMO_PKG10` 并读回 `HOME`/`SAP`/`recordChanges`，`delete` 带同一请求后由 `/sap/bc/adt/packages` 删掉（`via: adt`）。删除被拒时按 `E_TRANSPORT_LOCKED` 指名占用该名字的未释放请求。同一效果可用 `adt_object_delete type=DEVC`。`action=delete` 默认关闭，需要配置打开 `policy.capabilities.allowDeletePackage`，和释放需要 `allowReleaseTransport` 一样。【7.50 依据】无资源：7.50 的 discovery 未声明 `packages`
- **A33**（`adt_package` `action=tree_get`）：`tree_get` 把 `$TMP` 的树按对象类型分组，每个节点带名称、类型与数量，节点数取决于当前内容。本地包按用户限定作用域，`user` 参数就是官方客户端的 `user_name`。两版的树都经 ADT 的 `repository/nodestructure` 读取（7.50 实测：`$TMP` 答 122 个节点）；7.50 只有包自身的元数据（`action=get`）与约定仍走 bridge，因为该版本未声明 `packages` 集合。可选的 `descriptions` 使用仓库快速搜索。

- **A34**（`adt_package` `action=settings_get`, `action=settings_set`；`adt_system_facts` `action=package_settings_get`）：`settings_get` 按 packages V1/V2 settings 模板或 `/sap/bc/adt/packages/settings` 回退读取设置，按官方媒体协商并解析设置属性；`settings_set` 提交 `pkcs:settings`（或显式 `settingsXml`）并报告 AS 状态。N19 实测：两系统 `settings_get` 都可答，8.16 的 `package_settings_get` 可答；`settings_set` 未调用，因为本次未修改包。
- **A35**（`adt_package` `action=use_access_check`, `action=interface_get`, `action=interface_create`）：`use_access_check` 展开 `devck` 的 `checkuseaccess` 模板并带 `packagename`/`packageinterfacename` 与 `errsever`；`interface_get` 读取包接口文档，`interface_create` 写入 `pinf:packageInterface` 文档（可传输时带 `corrNr`）。N19 未创建包接口。

### 1.6 业务对象

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| A36 | `bopf/businessobjects` | BOPF 业务对象 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| A37 | `bopf` | BOPF 辅助服务 | ADT | 校验 ADT ✅<br>读取 ADT ✅ | 校验 ADT ✅<br>读取 ADT ✅ |

- **A36**（`adt_bopf` `action=model_get`, `action=document_get`）：`model_get` 读业务对象的模型（节点、持久化、元素、关联、动作、校验与查询），`document_get` 给原始 XML。

- **A37**（`adt_bopf` `action=validation_check`, `action=structure_fields_get`, `action=constants_get`, `action=contentassist_check`, `action=class_search`）：辅助服务展开 discovery 的 Validation/StructureFields/Constants/ContentAssist/ClassSearch 模板并解析官方状态/objectReference 文档。N19 未对真实系统运行。

## 2. 生命周期（检查、激活、锁）

### 2.1 写入与生命周期

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| B1 | `textelements/programs` | 文本元素（`PROG/P`） | ADT+Bridge | 读取 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |
| B2 | `{objectType}` | 仓库对象创建，经回读校验 | ADT | 创建 ADT ✅ | 创建 ADT ✅ |
| B3 | `{objectType}` | 加锁下的源码内容，经回读校验 | ADT | 修改 ADT ✅ | 修改 ADT ✅ |
| B4 | `{objectType}` | 对行范围、字符范围或文本出现的编辑 | ADT+MCP | 修改 ADT ✅ | 修改 ADT ✅ |
| B5 | `checkruns` | 语法与一致性检查，可选择报告器 | ADT | 检查 ADT ✅ | 检查 ADT ✅ |
| B6 | `activation` | 激活，可选强制运行 | ADT | 激活 ADT ✅ | 激活 ADT ✅ |
| B7 | `activation/inactiveobjects` | 已保存但未激活的对象 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| B8 | `deletion/delete` | 经删除服务移除仓库对象，并加以证明 | ADT | 删除 ADT ✅ | 删除 ADT ✅ |
| B9 | `core/lock` | 对象锁 | ADT+MCP | 读取 ADT ✅<br>释放 ADT ✅ | 读取 ADT ✅<br>释放 ADT ✅ |
| B10 | `deletion/delete` | 批量对象删除与删除检查 | ADT | 检查 ADT ✅<br>删除 ADT ✅ | 检查 ADT ✅<br>删除 ADT ✅ |

- **B1**（`adt_ddic` `action=text_elements_get`, `action=text_elements_set`; `adt_object_delete`）：写读 `symbols`/`selections`/`headings` 三段文本元素，`type` 选 `PROG`/`CLAS`/`FUGR`，`language` 作为 `sap-language` 发给文本元素资源（实测 8.16 上同一对象的三种语言读回同一份池，资源只维护一份），超长文本自动补 `@MaxLength`；结果以回读为准。写入带的是聚合文档 LOCK 答复里点名的请求（`CORRNR`），可传输对象不传请求号也能写（实测 8.16：不带它的 PUT 答 `400 Parameter corrNr could not be found.`）；某段自己的语法不收这组键时答 `changed: false, verified: false` 并附说明（headings 用 `listHeader=`/`columnHeader_1=`，不是数字键，实测 8.16）。7.50 未公布文本元素资源，三项均经 in-system API（写空正文即清空该段），bridge 关闭时答 `E_CAPABILITY_DISABLED`（`service-inactive`）。【7.50 依据】无资源：7.50 的 discovery 未声明 `textelements/programs`
- **B2**（`adt_object_create`）：创建对象并读回源码：`written.sha256Sent` 与 `written.sha256Read` 相等即内容一致（两者都按可比形式计算，存成 CRLF 的版本也答成相等），`written.verified` 是同一判决。`transportRequest` 在 7.50 必须是请求号；名字已存在时答 `created: false`。源码类对象必须带 `writeSource`（`DDLS`、`DDLX`、`DCLS`、`SRVD`、`BDEF` 与 `CLAS` 都拒绝空源码），例外是 `CLAS` 的 `classCategory=behaviorPool`/`behaviorImplementation`，此时类声明由服务器按根实体写好，并按官方新建行为实现的向导默认加 `final` 与 `testclasses`（`final`、`testClasses` 可显式覆盖）。创建自带的源码写入不吃调用者的请求号：LOCK 答复点名新对象所在的请求，保存就用它（两版实测：不带它的程序源码 PUT 答 `Parameter corrNr ... not found`）。未声明的参数在进入处理函数之前被拒绝，并在回答里点名。对象家族不发布的 `spec` 键同样被拒，包括 `fields`、`fixedValues` 里的行键。2026-12-14 实测：加这条校验之前，`spec: {"bogus": 1}` 会答 `created: true`，字段行写 `type` 而不是 `dataType` 的表只建出了客户端字段。
- **B3**（`adt_object_write`）：写入并读回；`activate` 一并激活，`check` 先跑语法检查（检查不过则保留已存文本且不激活），写完不残留锁。应答带 `sha256Sent` 与 `sha256Read`，两者都按可比形式计算，回读一致时必然相等。未声明的参数在进入处理函数之前被拒绝并点名。<br>传输请求：调用者给的号（先过策略允许清单）就是所用之号；没给时用该对象**已 arm** 的请求（`adt_transport action=arm`）；两者都没有时，把 LOCK 答复里点名的请求（`CORRNR`）**随保存一起发出**，应答带 `transportFromLock`。7.50 拒收不带号的程序源码 PUT，而保存之前只有 LOCK 答复会说出对象的预约号；`$TMP` 对象、以及名下请求全部已释放的对象，这里为空。仍然被拒的保存按系统原话转述；那句话是登录语言的，故不从词句推断第二次尝试，也绝不把该参数从重发中去掉。组织器点名对象必须落在的另一个号时，写入换该号重试一次并答 `transportCorrectedTo`。组织器自己的拒绝（例如它把对象按在另一个打开的请求里）按原话转述；SAP 也可能接受同一对象的第二个打开请求，那是组织器的规则，不是客户端的决定。
- **B4**（`adt_object_patch`）：按 `fromLine`/`toLine`、字符范围或 `find`（`regex`、`occurrence`）替换，给 `replacements`、`changedLines` 与写后读回的哈希。
- **B5**（`adt_object_check`）：跑语法与一致性检查，`reporter` 选报告器、`listReporters: true` 列可用报告器及其支持的类型；错误带行列与消息，行列取自消息自身的 `#start=` 片段（如 `[line 9, col 17]`）。报告器未公布或不覆盖对象类型时，在发请求前以 `E_INVALID_ARGUMENT` 拒绝并列出该报告器支持的类型，答复 `errors: 0` 只表示真的检查过。
- **B6**（`adt_object_activate`）：提交对象并激活：`preaudit` 先跑预审，`forced` 允许带错误激活，`objects` 按依赖顺序传（叶子在前）。除 ADT 类型外还认 `DYNP`（写 `程序/0100`）、`CUAD`（给程序名）、`SSFO`、`SSST`；`SHLP` 在本实现不是建模的对象类型，搜索帮助的写读走 `adt_ddic`（E8）。判据是对象离开未激活清单且没有错误消息；存储为未激活的 SmartForm 没有可生成的激活版，答复会直说。`preaudit` 只跳过客户端预检；SAP 自身的激活是整批事务。一批里有一项语法错误，整批就不激活，并列进 `remainingInactive`（未激活清单里该对象及其子部分的条目；清单读不到时列请求的对象本身）；`forced` 才是工作台的“仍然激活”，成功时回 `active:true` 与 `forced:true` 并保留激活器报告的消息。
- **B7**（`adt_inactive_list`）：列已保存未激活的对象（名称、类型、uri、用户与请求），`filter` 按名称子串过滤。清单按 SAP GUI 的样子给出**全部**条目；同一账号可能多人共用，别人的条目会并列出现。本次运行创建、写入、删除或激活过的条目带 `changedByUs`（`operations`、`at`）。该标记只存在于当前进程，重启即清空，因此之后别人的改动不会被算作本次的。`ours` 只依据带标记的条目给结论，`filter` 只影响显示、不影响该结论。
- **B8**（`adt_object_delete`）：删除前把对象备份到系统临时目录，删除后以对象文档与源码两处确认 404；`action=check` 只问可删性与引用（7.50 未公布该资源）；它是写在写闸门之前回答的读操作，所以 schema 顶层没有 `required`，按 action 的要求放在 `actionArguments`（`delete` 需 `confirm`，`check` 不需要）。`cascade` 先删依赖它的对象，范围有上限。`purgeOrphan` 移除已证明不存在对象的悬空 `TADIR` 行（经 bridge 的 `TADIR.PURGE`）。答复带 `purged` 与 `remaining`，因为返回码 0 而该行仍在，不算删除。8.16 实测：六行 `DELFLAG='X'` 对应的对象早已不存在，却一直阻止所属包被删除，而且没有任何版本会清掉它们（`KORRNUM` 为空、无 `E071` 行）。答复里的 `witness` 说明依据。7.50 上包删除答 `via: package-bridge`。`deleted` 只说明**本次调用**删掉了什么，`gone` 是最终状态：本来就已不存在的对象答 `deleted: false, gone: true, alreadyGone: true` 并附说明，两种情况因此可以区分。发布未提供通用删除服务的版本（7.50）会直接说明这一点，不再把资源自己的 404 转给调用方。`purgeOrphan` 只在对象被证明已不存在时清除残留的 `TADIR` 行，并且默认只清本地 `$TMP` 行：记录变更的包的目录行保持 SAP 自己删除留下的样子（`DELFLAG = 'X'`），除非配置打开 `policy.capabilities.allowTadirDelete`。`adt_tadir_sweep` 同一规则，会删行的清扫还需要 `confirm` 重复 `namePattern`。
- **B9**（`adt_lock` `action=list`, `action=gc_run`, `action=probe`）：`list` 列本服务器持有的锁，`gc_run` 释放（可给 `uri` 只放一个），`probe` 查某对象是否被锁并指出持有者。锁条目所属请求已不存在（`TK 117`）时答 `locked: true`、`kind: "lock-orphan"` 与那个请求号，`nextAction` 指向 `TLOCK`，不把这种情况说成“没锁”。

- **B10**（`adt_object_delete` `objects`）：批量 `check` 一次请求返回逐对象 verdict；批量 `delete` 对每个对象只加一次锁、通过一次 deletion service 请求发送并逐项返回 `deleted`/`gone`/`messages`/`lockReleased`，服务不可用时回退逐 URI 删除。`cascade` 对单对象与列表都在发送前拒绝，并指向 `adt_where_used` 加显式 `objects`。N19 中单对象删除在两系统上对六个一次性对象实测通过；批量检查在 8.16 实测通过。8.16 的 deletion service 仍返回“已经在编辑”消息但 `gone: true`，后续搜索、未激活列表与对象读取证明已删；7.50 的类和程序删除干净，表走 dictionary 路由（`verifiedBy: TADIR holds no row for it`）。

## 3. 仓库、检索与上下文

### 3.1 搜索

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| C1 | `repository/informationsystem/search` | 仓库快速搜索 | ADT | 读取 ADT ✅<br>结构化 ADT ✅ | 读取 ADT ✅<br>结构化 ADT ✅ |
| C2 | `features/repository/textsearch` | 本地源码文本搜索 | MCP | 读取 ADT ✅ | 读取 ADT ✅ |

- **C1**（`adt_search`）：按名称模式（`*`、`?`）查快速搜索，给名称、类型键、对象 URI 与包；`type`、`packageName`、`user` 收窄范围，`maxResults` 定条数，单次约 200 条封顶。`searchMode=structured` 改走通用 RIS 读取（`GET` 搜索集合，`RIS_REQUEST_TYPE=SEARCH_GENERIC`、`GENERIC_QUERY`、`RIS_MAX_RESULT`），并在本地按 `type`/`packages` 过滤，因为官方旧式 `SEARCH_SINGLE` XML POST 在 8.16 与 7.50 都返回服务端 500（实测）；答复带 `searchMode: structured`。
- **C2**（`adt_text_search`）：按 `query` 正则逐个读候选源码并本地匹配，给行号与上下文行；`nameQuery`、`type`、`packageName` 选候选，`contextLines`、`maxMatches`、`maxObjects` 定范围；候选或匹配达上限时答复以 `stoppedAtLimit`、`truncated` 说明。

### 3.2 仓库注册表与寻址

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| C3 | `sap/discovery` | 系统对象类型注册表 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| C4 | `repository/informationsystem` | 仓库分面与虚拟文件夹 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| C5 | `repository/informationsystem` | 读取仓库词表 | ADT | 发布状态 ADT ✅<br>可执行对象类型 ADT ✅<br>语言版本 ADT ➖<br>传输属性 ADT ➖<br>生成器 ADT ➖ | 发布状态 ADT ✅<br>可执行对象类型 ADT ✅<br>语言版本 ADT ✅<br>传输属性 ADT ✅<br>生成器 ADT ✅ |
| C6 | `sap/uri` | 对象 URI 与链接 | ADT+MCP | 读取 ADT ✅ | 读取 ADT ✅ |
| C7 | `repository/informationsystem/fullnamemapping` | 由对象 URI 反查仓库标识（包、对象类型、对象名） | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| C8 | `repository/nodepath` | 返回单个对象在仓库树中的位置 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **C3**（`adt_navigate` `action=object_types_list`）：给类型键、标签、类别、URI 模板与名称长度上限；`filter`、`capability`、`authorization` 过滤，答复另给 `capabilities` 与 `authorizations` 直方图，缺字段以 `absentFields` 点名。
- **C4**（`adt_repository` `action=facets_get`, `action=property_values_get`, `action=virtual_folders_list`）：`facets_get` 列可分组维度，`property_values_get` 给某维度取值，`virtual_folders_list` 按 `query` 归组并给对象数；分面带 `preCondition` 时用错被 422 拒绝，7.50 未公布该集合。
- **C5**（`adt_repository` `action=release_states_list`, `action=abap_language_versions_list`, `action=executable_object_types_list`, `action=transport_properties_get`, `action=generators_list`）：四张词表：`release_states_list`、`abap_language_versions_list`、`executable_object_types_list`、`generators_list`；7.50 只答 `release_states_list` 与 `executable_object_types_list`，`abap_language_versions_list` 与 `transport_properties_get` 按名称拒绝（该版本未公布），`generators_list` 答 `E_CAPABILITY_MISSING`。`transport_properties_get` 不是词表：要给 `uri`，答该对象的传输状态，空文档表示未记录。
- **C6**（`adt_object_uri`）：给 ADT URI 与 `adt://<系统>/<路径>` 链接，并读对象文档答 `exists` 与简短描述。类型的主集合未公布时，探测改用已公布的替代集合（7.50 实测：`/sap/bc/adt/ddic/tables` 不存在，`/sap/bc/adt/ddic/structures` 同时服务透明表）；只有在版本确实服务该类型的集合时，`404` 才当作“不存在”。若版本一个集合都不服务（7.50 搜索把表答在 `/vit/wb/object_type/tabldt/...`），`exists` 答 `null`、`reason: collection-not-served`，并提示用 `adt_search` 取对象自己的 URI。DDIC 视图（`VIEW/DV`）经 `/sap/bc/adt/vit/wb/object_type/viewdv/object_name/{name}` 这一通用工作台属性文档探测。实测：此前对一个搜索一秒前刚列出的表答了 `exists: false`。
- **C7**（`adt_repository` `action=full_name_get`）：由对象 URI 反查 TADIR 四字段与工作台类型键，也可传 `type`+`name`+`group`；`fullName` 与 `scope` 在服务端为空时不出现在答复里并附一句说明，映射不到时 `mapped: false`。
- **C8**（`adt_repository` `action=nodepath_get`）：给对象在仓库树中的层级，每层带 URI、类型、名称、上级 URI 与类别。

### 3.3 关系

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| C9 | `objectrelations/components` | 对象关系图 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |
| C10 | `objectrelations/network` | 对象周围的关系网络 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |

- **C9**（`adt_context` `action=relations_components_list`）：向对象 URI 发关系请求，答 `componentsResponse`，按关系类别列出组成项（对 `DDLS` 为空清单）；7.50 无该集合（404）。
- **C10**（`adt_context` `action=relations_network_get`）：给上下文清单（`ENV` 为默认，`supportsComponents`/`supportsReferences` 逐个标注）与该对象的节点与边；7.50 无该集合（404）。

### 3.5 分类

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| C11 | `classifications` | 对象分类，包括发布状态 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **C11**（`adt_context` `action=classification_get`）：给 `classifications` 文档（没有分类时清单为空），答复带原始 `body`。

### 3.6 ABAP Doc 与 KTD

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| C12 | `documentation/ktd/documents` | 对象的 ABAP Doc 与 KTD 文本 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **C12**（`adt_context` `action=documentation_get`）：答 `via` 与文本：`via: abap-doc-comments` 是从源码的 `"!` 注释拼出的 ABAP Doc，`via: ktd` 是对象的长文本，`via: none` 表示两者都没有（答复同时提示读源码里的普通注释）。

### 3.7 权限对象

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| C13 | `aps/iam` | 授权对象、字段与 SU24/SU22 缺省 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **C13**（`adt_context` `action=authorization_get`）：`kind` 选 `object`/`field`/`default`/`external`：`object` 给授权对象的字段与活动码，`field` 给该字段的域、检查表与输出长度，`default` 给 SU24 缺省所需的对象，`external` 给 SU22 的活动与检查指示；7.50 无此集合（`E_CAPABILITY_MISSING`）。

### 3.8 仓库属性、收藏与使用范围

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| C14 | `repository/informationsystem/objectproperties` | 仓库对象属性（`uri`/`facet`） | ADT | 读取 ADT ➖ | 读取 ADT ✅ |
| C15 | `repository/virtualfolders` | 仓库收藏与使用范围 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **C14**（`adt_repository` `action=object_properties_get`）：按 `uri` 与重复 `facet` 展开 discovery 的 `objectProperties` 模板，读取官方对象属性媒体并解析属性行。N19 实测：8.16 对一次性程序答出 17 个 facet（`SOURCETYPE`、`PACKAGE`、`OWNER`、`VERSION` 等）；7.50 未公布 objectProperties 服务，答 `E_NOT_ADVERTISED`。
- **C15**（`adt_repository` `action=favorites_get`, `action=usage_scope_get`）：`favorites_get` 读取 `virtualfolders` 的 `objectFavorites` 成员并解析收藏文档；`usage_scope_get` 按 `uri` 构造官方 usage-scope 请求（或直接发 `scopeXml`）并返回范围应答。

## 4. 源码对象

### 4.1 读取

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| D1 | `domain/object` | 仓库对象文档 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D2 | `domain/object` | 一次应答中的元数据、源码、大纲与未激活状态 | ADT+MCP | 读取 ADT ✅ | 读取 ADT ✅ |
| D3 | `domain/object` | 对象源码的单个版本 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D4 | `domain/object` | 符号列表，可选取自官方结构文档 | ADT+MCP | 读取 ADT ✅ | 读取 ADT ✅ |
| D5 | `abapsource/typehierarchy` | 类型层级 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D6 | `ddic/elementinfo` | 按位置或全名获取元素信息 | ADT | 按全名 ADT ✅<br>按位置 ADT ✅ | 按全名 ADT ✅<br>按位置 ADT ✅ |
| D7 | `domain/object` | 使用位置引用，可选含代码片段 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D8 | `domain/object` | 版本历史与逐行差异 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D9 | `domain/object` | 工作台所见的文件，使用官方 AFF 名称 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D10 | `domain/object` | 单个 AFF 文件，分页读取 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D11 | `domain/object` | 服务器驱动对象所链接的模式与表单配置 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D12 | `domain/object` | 任意已注册的对象类型 | ADT | 解析 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 解析 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **D1**（`adt_object_meta`）：给名称、类型键、描述、语言、负责人、包、创建与修改的时间与人、版本状态与 relation 链接；对象不存在答 `E_NOT_FOUND` 并给出拼接的 URI。
- **D2**（`adt_object_bundle`）：一次取回元数据、源码与大纲，另带 `lineCount`、`sha256` 与 `inactive`；`includeSource`、`includeOutline` 控制后两份是否读取 。`inactive` 按名字**加类型**归属判定（同名不同类型不算），未激活清单读不到时为 `null` 并在答复里说明，不按“已激活”作答。`FUGR/I` 与 `FUGR/FF` 可在 `name` 旁加 `group`；对已存在对象省略时由仓库快速搜索解析，答复带解析出的 `group` 与 `groupResolved: true`。
- **D3**（`adt_object_read`）：按 `version`（`active`/`inactive`/`workingArea`）读源码，`member` 收窄到一个方法，`include` 读类的包含；`offset`/`maxLines`  分页，超出字节预算报错而不是静默截断。`FUGR/I` 与 `FUGR/FF` 可在 `name` 旁加 `group`；显式值优先，省略时对已存在对象由仓库快速搜索解析（写、patch、删、检查、激活等对象工具共用同一解析器），结果回显为 `group` 与 `groupResolved: true`。搜索定位不到时答 `E_ARGUMENTS` 并点名 `group`；同名命中多个函数组时列出候选而不是猜（对 `SAPL<group>` 或 `L<group>…` 的 404 仍会点名能读的路子：`FUGR/I` + `group`、`adt_function action=include_list`）。容器作用域对象的创建始终显式给 `group`。目录里每个对象类型的 `type` 描述都写明键在哪里列（`adt_navigate action=object_types_list`）；未知类型点名最接近的键和拥有它的工具。
- **D4**（`adt_outline`）：列源码里的符号与行号，`structure: true` 改用对象结构资源（带嵌套、可见性与描述）。本地解析按语句读声明：链式 `TYPES:`/`DATA:` 的每一项都是一个符号，`BEGIN OF` 与 `END OF` 之间的分量不算，`DATA(...)` 按括号里的名字记一条。
- **D5**（`adt_codeintel` `action=type_hierarchy_get`）：在 `type`+`name`+`line`+`column` 上取类型层级，`direction` 选 full/super/sub，`depth` 限层数；7.50 忽略后两者返回整棵树。
- **D6**（`adt_element_info`）：按 `fullName` 或位置读元素的类型与属性（数据类型、长度、数据元素、四档标签、文档与链接），表字段用 `表.字段`；位置形式用 `type`+`name`（或 `uri`）加 `line`/`column`。方法参数与字典字段的所属表在 `members` 里分组给出，每组带自己的名字、类型与属性，不与元素自身的属性混在一起。版本在某个位置什么都描述不了时（关键字、空白）答 `empty: true` 并附说明：两版在此都答空的 `elementInfo` 文档，那是判决而不是解析失败。7.50 实测按全名可走官方字典元素资源 `/sap/bc/adt/ddic/elementinfo{?path,uri}{&type*}`（字段在 7.50 需带类型，如 `T000.MANDT` 配 `TABL/DTF`，工具自动补齐）；`codecompletion/elementinfo` 在 7.50 仍只答位置形式，因此按全名先走字典资源。
- **D7**（`adt_where_used`）：列引用位置，`maxResults` 限条数（服务端也截断，答复带 `capped`），每条给 URI、包与用法；`snippets: true` 取代码片段，`maxSnippets` 限条数；服务端不提供片段时答复以 `snippetNote` 说明；没有任何 usage 行而版本给了 `resultDescription` 时（7.50 对 DDLS 实测为“该位置不支持使用处清单”），那句话随 `note` 与零计数一起返回。
- **D8**（`adt_versions` `action=list`, `action=content_get`, `action=diff_get`, `adt_diff`）：`list` 给某 `part` 的版本清单，`content` 取某版正文（`maxLines`，默认 400 行，被截断时答复带 `nextAction` 告知用多少行可读全），`diff_get` 给 `version` 与 `against`，省略 `against` 则与**活动版本**比；`adt_diff` 比活动与未激活版本，给两侧 sha 与逐行差异。`part` 只接受对象公布的那几个，传别的会拒并列出可用的。版本正文按该 part 的存储形态作答；它与 `adt_object_read` 的 `source/main` 规范化视图在大小写与空行上可能不同，不代表内容变更。版本号按清单原样给出，**不可用编号猜新旧**，判断时间只看 `updatedAt`；它也不是 `VRSD-VERSNO` 的编号。
- **D9**（`adt_aff` `action=files_list`）：列 AFF 文件集（`affName`、主文件、可读性、语言分片）。一次请求问**对象**是否存在并给出 `exists`/`existsVia`，因为 `readable` 说的是本服务器能读哪种文件，不是对象在不在；`probe: true` 时再逐文件给 `exists` 与 HTTP 状态。
- **D10**（`adt_aff` `action=read`）：读一个 AFF 文件，给 `lineRange`/`totalLines`/`truncated`、字节数与 sha；短名可用，未声明的名字以 `E_INVALID_ARGUMENT` 拒绝并列出全部 AFF 名。
- **D11**（`adt_aff` `action=specification_get`）：给服务器驱动对象的 JSON 模式与表单配置；普通对象答 `jsonSchema: null`，并逐文件给存在性与媒体类型。
- **D12**（`adt_any_object` `action=resolve`, `action=get`, `action=set`, `action=delete`）：`resolve` 给标签、寻址方式、URI 模板、媒体类型与名称长度上限；`get` 给文档原文；`set` 写的是**对象文档**（该类型自己 PUT 收的 XML，不是源码文本）并激活，且必须给 `packageName`，因为 `policy.writePackages` 按它校验；`delete` 走通用删除服务，用对象文档与源码两处确认消失，因此没有该服务的版本（7.50）按名称拒绝并指向 `adt_object_delete`。`vit` 地址只对部分类型作答（其余类型答 `uriMappingError`），因此不作存在性依据。
- **DDIC 同名解析（D1–D4、D8）**：`TABL`、`STRU`、`TTYP`、`VIEW`、`DDLS` 共用的名字在同一次调用里完成自愈。工具先用仓库 quickSearch 查精确名字，再用准确类型重新执行自己的读取（SQL 视图名能映射到 CDS 视图时同时改成 CDS 视图名），并在答复里加 `requestedType`、`resolvedType`、`resolvedTypeLabel`、改名时的 `requestedName`/`resolvedName` 以及说明解析类型的 `typeNote`。读取走替代集合时，先做这次搜索预检再读（7.50 实测：`/ddic/tables` 未公布，`/ddic/structures` 同时服务表与生成的 DDIC 视图）。生成的 DDIC 视图（`VIEW/DV`）在 ADT 上没有 DDL 源：`/sap/bc/adt/ddic/views/{name}` 会答 500 HTML 页，因此从不请求；`adt_object_read` 从 `/vit/wb/object_type/viewdv/object_name/{name}` 返回通用属性文档，并说明没有 DDL 源、行列该从哪里读，`adt_object_meta`、`adt_object_bundle`、`adt_outline`、`adt_object_uri` 也用同一份文档。CDS 视图名或 `@AbapCatalog.sqlViewName` 给出的 SQL 视图名，经 `CDSVIEWS`（8.16）或 `RSODPABAPCDSVIEW`（7.50）映射到 `DDLS`，查询走 `POST /datapreview/ddic` 并在请求体给完整 `SELECT`。所有候选都读不到时，只答请求类型自己的 `E_NOT_FOUND`，不拿调用方没问的类型说事。

### 4.2 重构与代码导航

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| D13 | `refactorings` | 符号重命名，覆盖所有受影响对象，逐范围验证 | ADT | 修改 ADT ✅ | 修改 ADT ✅ |
| D14 | `refactorings` | 包变更 | ADT | 修改 ADT ✅ | 修改 ADT ✅ |
| D15 | `abapsource/occurencemarkers` | 源码位置上符号的全部出现 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D16 | `abapsource/codecompletion/proposal` | 光标位置的补全建议 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D17 | `navigation/target` | 源码位置处的跳转定义 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D18 | `abapsource/codecompletion/insertion` | 代码补全插入与语言服务可用性 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **D13**（`adt_refactor` `action=rename`）：在 `type`+`name`+`line`+`column` 上给 `newName` 重命名，`preview` 只给计划；执行后逐范围读回验证。重构文档要写清改动落在哪个请求：调用者给的或已 arm 的，否则用对象自己 LOCK 答复里点名的请求（`CORRNR`，只读不写）；7.50 对空 `transport` 元素答 `500 refactoringError`、对缺该元素答 `400 ... expects the element transport`。
- **D14**（`adt_refactor` `action=move`）：迁包：`evaluate`/`preview` 给变更文档，执行需 `transportRequest`（`$TMP` 除外），以对象 `packageRef` 验证落点。
- **D15**（`adt_codeintel` `action=occurrences_get`）：给符号的全部出现（声明、读取、写入）与行列范围；列号按 0 基换算。
- **D16**（`adt_codeintel` `action=completion_get`）：给光标位置的补全候选及其种类与可见性。
- **D17**（`adt_codeintel` `action=definition_get`）：给引用处的目标对象与源码位置；7.50 把裸 `adtcore:objectReference` 当根元素答（无外层包装），这种形状也读；服务解析不到目标时答 `E_NOT_FOUND`。

- **D18**（`adt_codeintel` `action=insertion_get`）：向官方 `/sap/bc/adt/abapsource/codecompletion/insertion` 发送带 `uri`/`patternKey` 的请求，并在 500 时保留 `patternKey` 回退；四个语言服务按已缓存 discovery 检查可用性，版本未公布时答 `E_NOT_ADVERTISED`。N19 未对真实系统运行。

### 4.3 包含文件与方法

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| D19 | `oo/classes` | ABAP 类（`CLAS/OC`）包含文件 | ADT | 读取 ADT ✅<br>修改 ADT ✅ | 读取 ADT ✅<br>修改 ADT ✅ |
| D20 | `oo/classes` | ABAP 类方法（`CLAS/OC`）声明 | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **D19**（`adt_object_read`, `adt_object_write`）：读写的类包含：`definitions`、`implementations`、`macros`、`testclasses`、`localtypes`；未声明的包含名按名字拒绝并列出该对象的全部包含。
- **D20**（`adt_class_method` `action=list`, `action=create`, `action=update`, `action=delete`）：`list` 给方法名、段、签名与行号；`create` 声明并追加实现桩；`update` 换签名；`delete` 同时移除声明与实现。

### 4.4 函数组与函数模块

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| D21 | `functions/groups` | 函数组与函数模块源码（`FUGR/F`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **D21**（`adt_function` `action=group_get`, `action=module_get`, `action=include_list`; `adt_object_create`, `adt_object_write`, `adt_object_delete`）：`group_get`/`module_get`/`include_list` 读函数组与模块，建改删走 `adt_object_create`/`write`/`delete`；创建始终显式给 `group`，已存在模块省略 `group` 时由仓库搜索解析并回显 `group` / `groupResolved: true`；模块源码必须是 ADT 内联签名，注释块式的 Local Interface 会被拒 。工作台会把内联签名重排成它自己的存储形状，`IMPORTING` 与 `EXPORTING` 各占一行 。因此带内联签名的建或写会答 `verified: false` 与 `firstDivergence`，而回读是同 一个函数。这是版本自己的规范化，不是丢写；两版实测。

## 5. 字典

### 5.1 表（TABL/DT）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E1 | `ddic/tables` | 表（`TABL/DT`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |
| E2 | `ddic/db/settings` | 表（`TABL/DT`）技术设置 | ADT+Bridge | 读取 ADT ➖ / Bridge ✅ | 读取 ADT ✅ |

- **E1**（`adt_ddic` `action=table_fields_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`）：`table_fields_get` 给字段与键标记；名字指的不是表或结构时，答复会说明它实际是什么类型，而不是只答「不存在」。`adt_object_create`/`write`/`delete` 建改删表。服务 `ddic/tables` 的版本上，POST 只建骨架（`key client : abap.clnt not null`）。带 `fields` 的创建会把字段 DDL 写进骨架并在同一次调用里激活，因此一次调用就得到调用者描述的表。8.16 实测：创建后 `fields` 读回 `mandt`、`id`、`text`，无需再写一次。`dataClass`/`sizeCategory` 是字典路线的入参；8.16 的技术设置保持版本自己的值，由 E2 读取。7.50 无 `ddic/tables` 集合：创建与删除经字典，但该版本的 `/ddic/structures` 集合服务已有表的 DDL，所以 `adt_object_write` 与激活在 `/ddic/structures/<name>/source/main` 上工作，修改可走 ADT（7.50 用一次性表实测：改写并激活成功）。两集合都不服务时才回退字典改写。写入按未激活版逐字段核对，长度与小数只在 DDL 写明时才比较，`activate` 为真时再激活。名字不存在时在写入前就拒绝。删除在有删除服务的版本走删除服务，否则走 `RS_DD_DELETE_OBJ`；`delete` 步答 `DELETED = 'X'` 时，`directory` 步答 1 不否定删除；可传输包要等请求释放才清 `TADIR` 行。【7.50 依据】创建与删除无资源：7.50 的 discovery 未声明 `ddic/tables`（官方表编辑器也要求 `tabldt` 词条，7.50 没有）；读取与修改走 7.50 公布的 `/ddic/structures` 替代集合。
- **E2**（`adt_ddic` `action=table_settings_get`）：读数据类、大小类别与日志标记；只读，不提供写入。7.50 无表设置集合，读取经字典取 `DD09L`，形状与 ADT 文档一致：`dataClassCategory`/`dataClass` 是 `DD09L-TABART`，`sizeCategory` 是 `DD09L-TABKAT`，`storageType` 是 `DD09L-SPEICHPUFF`，`loggingEnabled` 是 `DD09L-PROTOKOLL = 'X'`。（`SPEICHPUFF` 是缓冲区的存储标志，不是大小类别；把它当大小类别读，会让真实类别为 0 的每张表都答空；7.50 的 `T000` 实测。）字典里不存在的名字答「不存在」，不再答空设置。【7.50 依据】无资源：7.50 的 discovery 未声明 `ddic/db/settings`

### 5.2 结构（TABL/DS）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E3 | `ddic/structures` | 结构（`TABL/DS`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **E3**（`adt_ddic` `action=structure_fields_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`）：`structure_fields_get` 给字段与键标记；创建用 `STRU`，先读骨架再写，因为骨架关键字随版本不同：7.50 是 `define type`，8.16 是 `define structure`。骨架的注记要保留：不带 `@AbapCatalog.enhancementCategory` 的源会被 7.50 以 405「因源错误未保存」拒绝（实测）。要求时写入在同一次调用里激活，字段表就是证据：两版实测，写进去的结构读回声明的字段与键。

### 5.3 数据元素（DTEL/DE）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E4 | `ddic/dataelements` | 数据元素（`DTEL/DE`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **E4**（`adt_ddic` `action=dtel_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`）：`dtel_get` 给类型、长度与四档标签（8.16 实测 `MANDT` 答 `shortLabel`/`mediumLabel`/`longLabel`/`headingLabel`）。创建传 XML 文档，传 DDL 文本会被 400 拒绝。服务 `ddic/dataelements` 的版本上创建只建类型为空的骨架，类型与标签由随后的写入保存；文档必须是该版本自己的形状（`adt_object_read` 读到的），因为按别的版本形状写的文档，其未知元素会被静默丢弃。8.16 实测：7.50 形状的文档存下了类型与长度，没有标签。文档还必须带 `adtcore:masterLanguage` 与 `adtcore:language`：不带时标签会存在另一种语言键下，会话语言读回四档标签全为 `null`（8.16 实测；读出的文档本身就带这两个属性）。

### 5.4 域（DOMA/DD）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E5 | `ddic/domains` | 域（`DOMA/DD`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **E5**（`adt_ddic` `action=domain_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`）：`domain_get` 给数据类型、长度与固定值；创建与修改按骨架写入并激活（8.16 `via: adt`，7.50 `via: bridge`）。7.50 无域集合，读、建、删都经字典。创建在一次调用里写完定义并激活：7.50 实测，创建后 `domain_get` 立刻答出 `CHAR`、长度 5 与固定值，创建的 `steps` 带激活。改写接收域文档，以 `DDIF_DOMA_PUT` 存储，核对类型、长度、值表与固定值，`activate` 为真时再激活；实测长度 5 改 6、一个固定值改两个，`verified: true`。字典里不存在的名字答「不存在」。8.16 的固定值在 `<doma:content><doma:valueInformation><doma:fixValues>` 下，要写的文档就是 `adt_object_read` 读到的那个；根级 `<doma:fixValues>` 会被静默丢弃（实测）。【7.50 依据】无资源：7.50 的 discovery 未声明 `ddic/domains`

### 5.5 表类型（TTYP/DA）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E6 | `ddic/tabletypes` | 表类型（`TTYP/DA`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>删除 ADT ✅ |

- **E6**（`adt_ddic` `action=table_type_get`; `adt_object_create`, `adt_object_delete`）：`table_type_get` 给行类型、访问方式与键定义；`accessType` 随创建文档写入。8.16 的 POST 只存骨架；实测，写着 `CHAR(20)`、sorted、unique 的文档读回 `CHAR(1)`、standard、nonUnique。因此带行类型的创建会把同一份文档再写一次并激活，一次调用即得到要求的表类型。修复后实测：sorted、unique、长度 20 读回一致。7.50 无表类型集合，读、建、删经字典，创建即激活。`keyKind: "unique"` 配标准表是系统自己的规则而非本服务器的拒绝：激活器答 `DO 832`（主键种类改为非唯一），定义以该提示为活动版。两版都不存在的名字答「不存在」。【7.50 依据】无资源：7.50 的 discovery 未声明 `ddic/tabletypes`

### 5.6 锁对象（ENQU/DL）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E7 | `ddic/lockobjects/sources` | 锁对象（`ENQU/DL`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>删除 ADT ➖ / Bridge ✅ |

- **E7**（`adt_ddic` `action=lock_object_get`, `action=lock_object_create`, `action=lock_object_delete`, `action=lock_object_modes_list`）：`lock_object_get` 读抬头与键参数，`lock_object_create` 只建（`primaryTable`、`lockMode`、`parameters`、`secondaryTables`、`allowRfc`），`lock_object_delete` 删，`lock_object_modes_list` 给 11 种模式取值。主表默认取键字段作锁参数；SAP 表不能作主表，会以拒绝作答。删除总会做权限检查，因此 `authorizationChecked` 恒为 `true`。7.50 无锁对象集合，三项均经字典：读是 `LOCKOBJECT.READ`，字典里不存在的名字答「不存在」（实测）；创建在一次调用里登记、写入、激活（`DDIF_ENQU_ACTIVATE`）并读回核对；删除是 `RS_DD_DELETE_OBJ`（实测 `DELETED = 'X'`）。8.16 的 `read` 走 ADT 文档 `GET`，返回活动的 `<enqu:lockobject>` 文档；建、删两版都走字典 API（`LOCKOBJECT.SAVE` / `LOCKOBJECT.DELETE`，即 `DDIF_ENQU_PUT` / `RS_DD_DELETE_OBJ`），abapGit 处理 ENQU 也只走这条，`zcl_abapgit_object_enqu` 只认这些。建约一秒作答，并从 `DD27P` 读回参数；删除的副本取自字典（`backup.status: "dictionary"`，不是文档），删完后读回 404。`lock_object_modes_list` 两版都给 11 个 `ENQMODE` 取值（有命名项资源的版本读资源，否则经域读）。锁对象名必须以 `E` 开头。`TR_TADIR_INTERFACE` 对 `Z` 开头的 `ENQU` 答 `TO 131`（「测试对象不能建在外部命名空间」），留下的对象既不可传输，也不能经 `RS_DD_DELETE_OBJ` 删除；7.50 实测，该调用随后索要开发者密钥。**本工具不提供修改**：同名对象已存在时，`lock_object_create` 以 `E_UNSUPPORTED` 拒绝（按 `DD25L` 抬头探测判定）。需要修改时先删除再重建，或用 `adt_object_write type=ENQU` 改文档。写入没有单独的 `PUT` 动作，需要修改时先删除再重建。【7.50 依据】无资源：7.50 的 discovery 未声明 `ddic/lockobjects/sources`

### 5.7 搜索帮助

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E8 | - | 搜索帮助 | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |

- **E8**（`adt_ddic` `action=search_help_get`, `action=search_help_save`, `action=search_help_delete`）：`search_help_get` 读抬头、文本、参数与包含的帮助；`search_help_save` 建或改（`selectionMethod`、`helpParameters`、`textTable`、`exitFunction`、`hotkey`，`create` 决定是否新登记）；`search_help_delete` 删。`CLNT` 与 `LANG` 类型的参数写不进去。保存会写定义并在同一次调用里请求激活器（`DDIF_SHLP_ACTIVATE`，除非 `activate:false`）；**两版实测：激活器答 code 0，却没有留下活动版。** 读回答 `state: "N"` 与 `DD 109`（未激活），`DD30L` 只有 `AS4LOCAL = 'N'` 一行。因此本实现能建、读、删搜索帮助，而升为活动版是已知缺口（验收日志记 BLOCKED）。建、改、删两版实测：参数表、选择方法与改过的热键都按发出的读回，删除答 `DELETED = 'X'`，再读时字典里已无该变式。7.50 与 8.16 的读都由 bridge 经 in-system API 提供（两版都没有搜索帮助集合）。【7.50 依据】无资源：7.50 与 8.16 都没有任何搜索帮助集合，定义只能走 DDIF

### 5.8 消息类（MSAG/N）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E9 | `messageclass` | 消息类（`MSAG/N`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |
| E10 | `ddic` | DDIC parser info 与 SQLScript 校验 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **E9**（`adt_ddic` `action=message_class_get`, `action=message_class_save`, `action=message_class_delete`, `action=message_class_longtext_get`; `adt_object_create`）：`message_class_get`/`save`/`delete` 读写消息类，`messages` 按号 upsert，`deletedMessages` 删号，`message_class_longtext` 读某条长文本。`adt_object_create` 能建出类（201），但留下的是骨架，`message_class_save` 填不进去：PUT 答 200，类里仍是原样（两版实测，激活一次后也一样）。一条可用的路线是 `message_class_save createIfMissing: true`：建、写、核对在一次调用里完成（两版实测 `verified: true`）。这样建出的类读回时带消息，也能经删除服务删掉。

- **E10**（`adt_ddic` `action=drul_parser_info_get`, `action=sqlscript_validation_run`）：`drul_parser_info_get` 按 discovery `drul/parser/info` 读取官方 parser info 媒体；`sqlscript_validation_run` 向 DDIC validation 成员（带旧路径回退）提交官方 `objtype=SQSC/DU` 请求并解析 StatusMessage 诊断。

## 6. CDS、RAP 与服务

### 6.1 数据定义（DDLS/DF）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F1 | `ddic/ddl/sources` | 数据定义（`DDLS/DF`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |
| F2 | `ddic/ddl/dependencies` | CDS 依赖图（`DDLS/DF`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |
| F3 | `ddic/ddl/elementinfo` | CDS 字段信息（`DDLS/DF`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |
| F4 | `ddic/ddl/validation` | 数据定义校验（`DDLS/DF`） | ADT | 校验 ADT ✅<br>检查 ADT ✅ | 校验 ADT ✅<br>检查 ADT ✅ |
| F5 | `aunit/dbtestdoubles/cds` | CDS 测试替身（`DDLS/DF`） | ADT | 依赖 ADT ➖<br>字段 ADT ➖<br>校验 ADT ➖<br>用例 ADT ➖ | 依赖 ADT ✅<br>字段 ADT ✅<br>校验 ADT ✅<br>用例 ADT ✅ |

- **F1**（`adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`; `adt_ddic` `action=ddl_create_statements_get`）：`adt_object_create`/`read`/`write`/`delete` 完成 DDL 源全流程；`adt_ddic action=ddl_create_statements_get` 按源生成建视图 SQL（8.16 带 `statementType`，7.50 给 `type: VIEW/DV`）。实体名可与 DDL 源名不同，写 DCL 时用实体名。
- **F2**（`adt_cds` `action=dependencies_get`）：`adt_cds action=dependencies_get` 读依赖图，每条带 `depth`（1 为视图自己直接读的实体），答复另给 `direct` 计数；`withAssociations` 跟随关联，`dependencyLevel` 定深度；8.16 另给 `dbExists` 与 `acState`，其文档里 `RELATED_OBJECTS_TREE` 一节的节点不带 `RELATION`，不是读依赖，不出现在清单里。
- **F3**（`adt_cds` `action=element_get`）：`adt_cds action=element_get` 按 `VIEW.FIELD` 读类型、长度与四档标签；字段不暴露时答 `found: false`，表达式字段无 `ddicDataElement`；嵌套分量（如字段所属的表）在 `members` 里单独给出。
- **F4**（`adt_cds` `action=ddl_validation_check`, `action=migration_check`）：`adt_cds action=ddl_validation_check` 必须传 `packageName` 与 `description`（缺 `packageName` 在发请求前拒绝并说明 `$TMP` 免请求），答名称是否可用（`usable`、`severity`）；`action=migration_check` 检查 DDIC 视图能否改成视图实体（7.50 无此服务）。7.50 声明同一 `ddic/ddl/validation` 集合并能回答 `ddl_validation_check`（7.50 实测：`$TMP` 里的临时名字答 `severity: OK`、`usable: true`）。【7.50 依据】7.50 有 DDLS 检查资源但没有 `ddic/ddl/migration/*`，因此 `migration_check` 在该版本没有可调用的服务。
- **F5**（`adt_cds` `action=test_dependencies_get`, `action=test_fields_get`, `action=test_validation_check`, `action=test_cases_list`）：`adt_cds action=test_dependencies_get`/`test_fields_get`/`test_validation_check`/`test_cases_list` 给测试替身的依赖、字段与建议用例；`test_fields_get` 把关联（`type=NODE` 或点号开头的名字）与列分开，`count` 只算列，关联在 `associations` 里；`keyFlag` 取服务自身 `KEYFIELD`，不是字典键。8.16 用一个读 `T000` 的视图测得：`dependencies` 答出带 `FROM` 节点的树，`dependencies/info` 答 17 列，`validation` 对该视返回 `OK`，`testcases` 给出 `test_cds_view`。【7.50 依据】无资源：7.50 的 discovery 未声明 `aunit/dbtestdoubles/cds`，两个依赖成员答 404（`Ressource /sap/bc/adt/aunit/dbtestdoubles/cds/dependencies existiert nicht`，实测），`validation`/`testcases` 在发请求前即被拒

### 6.2 访问控制定义（DCLS/DL）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F6 | `acm/dcl/sources` | 访问控制定义（`DCLS/DL`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **F6**（`adt_cds` `action=dcl_get`; `adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`）：`adt_cds action=dcl_get` 读源码，`adt_object_create`/`read`/`write`/`delete` 建读改写删。权限关系按实测：8.16 上 `@MappingRole: true` 加 `grant select on <实体>` 即可创建并激活；7.50 上同一份源码激活被拒（`MAPPINGROLE wird nur in Kombination mit ASPECT PFCG_AUTH unterstützt`）。角色必须带 `where ( <实体字段> ) = aspect pfcg_auth( <权限对象>, <权限对象字段>, ACTVT = '03' )`，且**字段名裸写**：裸名到权限对象里查，因此实体字段要与权限对象字段同名。写成 `AuthObjField = <实体字段>` 会被当作常量映射，报 `Anzahl d.Entitätsfelder u.Berechtigungsobjektsfelder stimmt nicht überein`。

### 6.3 元数据扩展（DDLX/EX）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F7 | `ddic/ddlx/sources` | CDS 元数据扩展（`DDLX/EX`） | ADT | 创建 ADT ➖<br>读取 ADT ➖<br>修改 ADT ➖<br>删除 ADT ➖ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **F7**（`adt_cds` `action=ddlx_get`; `adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`）：`adt_cds action=ddlx_get` 读源码，`adt_object_create`/`read`/`write`/`delete` 建读改写删；基础视图需 `@Metadata.allowExtensions: true`，扩展至少要有一条注解（`SDDIC_ADT_DDLX 014`/`065`）。【7.50 依据】无资源：7.50 的 discovery 未声明 `ddic/ddlx/sources`

### 6.4 服务定义（SRVD/SRV）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F8 | `ddic/srvd/sources` | 服务定义（`SRVD/SRV`） | ADT | 创建 ADT ➖<br>读取 ADT ➖<br>修改 ADT ➖<br>删除 ADT ➖ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **F8**（`adt_cds` `action=srvd_get`; `adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`）：`adt_cds action=srvd_get` 读源码，`adt_object_create`/`read`/`write`/`delete` 建读改写删；同一实体重复 expose 带警告 `SDDIC_ADT_SRVD 010`，扩展（DDLX）不能作为暴露对象（`004`）。创建文档必须带类型：不带时 8.16 答 400 `Service Definition type '' does not exist` 且什么都不写，因此 `adt_object_create` 自己写 `srvdSourceType="S"`，扩展要用另一种时传 `sourceType: "X"`（实测）。`expose` 要求 CDS 实体存在且已激活；视图实体激活被取消时 SRVD 答 `Entity '<name>' does not exist`（`SDDIC_ADT_SRVD 004`）。【7.50 依据】无资源：7.50 的 discovery 未声明 `ddic/srvd/sources`，创建也无字典路线

### 6.5 行为定义（BDEF/BDO）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F9 | `bo/behaviordefinitions` | 行为定义（`BDEF/BDO`） | ADT | 创建 ADT ➖<br>读取 ADT ➖<br>修改 ADT ➖<br>删除 ADT ➖<br>校验 ADT ➖ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅<br>校验 ADT ✅ |
| F10 | `bo/behaviordefinitions` | 行为池的 RAP 处理器骨架（`BDEF/BDO`） | ADT+MCP | 创建 ADT ➖<br>读取 ADT ➖<br>修改 ADT ➖<br>删除 ADT ➖ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **F9**（`adt_cds` `action=rap_bo_structure_get`, `action=bdef_validation_check`; `adt_object_create`, `adt_object_write`, `adt_object_delete`）：`adt_cds action=rap_bo_structure_get` 读实体与允许的操作，`adt_object_create`/`write`/`delete` 建改删；`bdef_validation_check` 把已保存的源码 POST 到 `bo/behaviordefinitions/validation` 并原样报告应答。BDEF 名必须等于根视图实体名，`managed` 块需 `persistent table` 与 `lock master`。`operations` 只列启用的标准操作（`create`/`update`/`delete`/`read`/`lock`/`authorization`）。8.16 用一个建在 `$TMP` 表上的根视图实体测得：创建写了源码并激活（只有警告：池类还不存在、键字段应为 readonly、`TRDIR-SUBC`），`rap_bo_structure_get` 答出实体与其五个操作，`bdef_validation_check` 在 200 上给空消息表。根视图实体不能暴露客户端字段（`Client field is not allowed in the entity view`，`SDDL_PARSER_MSG 427`，实测）。这也是 RAP 根视图要从 `MANDT` 之下开始的原因。【7.50 依据】无资源、也无桥可接：7.50 的 discovery 未声明 `bo/behaviordefinitions`，而行为定义是该版本内核没有的对象类型，系统内同样没有可调用的东西。
- **F10**（`adt_cds` `action=rap_handler_skeleton_create`; `adt_object_create`）：`adt_object_create classCategory=behaviorPool behaviorDefinition=<BDEF>` 写 `CLASS <name> DEFINITION PUBLIC ABSTRACT FINAL FOR BEHAVIOR OF <bdef>.`（Eclipse 写的正是这段骨架）并激活；`action=rap_handler_skeleton_create` 随后生成 `lhc_*` 并激活行为池。`pool`、`dryRun`、`transportRequest` 可调，`pool` 省略时取 BDEF 自己写的实现类，该类名可以带命名空间。只传 `classCategory=behaviorPool` 而不传 `behaviorDefinition` 时，类留着 `CLASS <name> DEFINITION PUBLIC.` 骨架，生成器随后答 404 `Resource CLASS_INCLUDE <name> does not exist`（8.16 实测）；`dryRun: true` 只回骨架源码不写入。【7.50 依据】无资源、也无桥可接：7.50 的 discovery 未声明 `bo/behaviordefinitions`，而行为定义是该版本内核没有的对象类型，系统内同样没有可调用的东西。

### 6.6 注解定义（DDLA/ADF）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F11 | `ddic/ddla/sources` | CDS 注解定义（`DDLA/ADF`） | ADT | 读取 ADT ➖ | 读取 ADT ✅ |

- **F11**（`adt_ddic` `action=annotation_definition_get`）：`annotation_definition_get` 读定义源码、描述与 `DDLA_RT_HEADER` 生成的运行期元素。8.16 实测：`ABAPCATALOG` 答出描述、三种语言、506 行源码与其运行期元素表。**写删不提供**：ADT 创建资源要求 `S_DDLACRUD`，字典持久化类在 8.16 已不存在，没有一条路对所有用户可用；定义请在 Eclipse 中创建。【7.50 依据】无资源：注解定义随 ABAP 7.53 才到，7.50 的 discovery 未声明 `ddic/ddla/sources`；拒绝语点明了这一点（`annotation definitions arrive with ABAP 7.53`）

### 6.7 服务绑定（SRVB/SVB）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F12 | `businessservices/bindings` | 服务绑定（`SRVB/SVB`）类型 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |
| F13 | `businessservices` | 服务绑定（`SRVB/SVB`）发布 | ADT | 创建 ADT ➖<br>读取 ADT ➖<br>删除 ADT ➖ | 创建 ADT ✅<br>读取 ADT ✅<br>删除 ADT ✅ |
| F14 | `bo/behaviordefinitions` | 行为定义工具辅助 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |
| F15 | `businessservices/bindings` | 服务绑定发现与服务信息 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |
| F16 | `acm/dcl/sources` | DCL 校验与相关对象读取 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| F17 | `ddic/ddl/sources` | CDS 注解、元素映射与迁移读取 | ADT | 元素映射策略 ADT ✅<br>注解定义 ADT ➖<br>迁移 ADT ➖ | 元素映射策略 ADT ✅<br>注解定义 ADT ✅<br>迁移 ADT ✅ |

- **F12**（`adt_cds` `action=srvb_types_list`）：读 `srvb_types_list`，给绑定类型清单；8.16 答六行：`INA`、OData V2（`ODATA`/`0` 与 `1`）、OData V4（`ODATA`/`0` 与 `1`）与 `SQL`/`1`。7.50 未公布该集合，答 404（`Ressource /sap/bc/adt/businessservices/bindings/bindingtypes existiert nicht`，实测），其对象类型注册表里也没有 `SRV*` 类型。【7.50 依据】无资源：7.50 的 discovery 未声明 `businessservices/bindings`
- **F13**（`adt_release_service` `action=publish`, `action=unpublish`, `action=cleanup`; `adt_object_create`, `adt_object_read`, `adt_object_delete`）：`publish`/`unpublish` 发布与撤销发布：`bindingType` 选 OData V2/V4，`serviceName`/`serviceVersion` 覆盖服务名；删除绑定会先撤销发布并清 `IWSG`/`IWOM` 行。在端点激活上失败的发布尝试仍可能留下网关注册行：8.16 上 `IWMO`/`IWSV` 行 `ZDEMO_F8_SRVD ... 0001` 在绑定与服务定义都删掉后仍在（实测）。ADT 没有删这些行的资源，因此 `action=cleanup` 直接执行 `/IWFND/MAINT_SERVICE` 做的系统内清扫。它按**服务组**与版本寻址，即 `IWSG`/`IWSV` 的 `TADIR` 行名，带空格的写法也认；答复给 `rowsAfter` 与模块自己的分步返回码（`delete_rc`、`registry_rc`、`group_rc`、`model_rc`、`purge_rc`），该组一行不剩时 `ok` 为真。删这些行本身也走同一套清扫：`adt_any_object action=delete type=IWMO|IWSV|IWSG|IWOM|OA2S name=<TADIR 行名>` 从行名里读出组与版本（三种写法），答复 `group`、`version`、`rowsAfter` 与分步返回码。8.16 实测：`ZDEMO_F8_SRVD 0001` 从 `rowsBefore: 2` 变为 `rowsAfter: 0`（一行 `IWMO`、一行 `IWSV`）；再跑一次答 `no gateway registration carries this group` 且 `rowsAfter: 0`。读取答的是绑定文档本身，带 `srvb:published`、`srvb:bindingCreated` 与 `srvb:allowedAction`（8.16 实测：刚建好时 `published="false"`、`allowedAction="PUBLISH"`）。新建的绑定必须先**激活**才能发布；没激活时两个作业都答 `Service Binding <name> does not exist`，因此 `adt_object_create type=SRVB` 自己做完激活（8.16 实测）。8.16 实测（Customizing Client）：OData V4 的发布与撤销发布都在 200 上带 `severity: ERROR`，答 `(Un-)Publishing of SRVB <name> in Customizing Client not allowed`。它的撤销发布作业还要求 `objectReferences` 正文；不带时答 400 `the system expects the element {http://www.sap.com/adt/core}objectReferences`；OData V2 的撤销发布答 `OK`（`service <name> with version 0001 un-published locally`）。V2 的发布被端点激活拒绝：`Activating Local Service Endpoint of service <name> with version 0001 failed`，长文本 `metadata not loaded - see /IWBEP/ERROR_LOG - Service Definition is not available`。本机网关模型是系统的定制问题，不是调用的问题：同一个作业、绑定与服务定义正是 Eclipse 发出的那些。【7.50 依据】无资源：7.50 的 discovery 未声明 `businessservices`，两个作业都答 404

- **F14**（`adt_cds` `action=bdef_parserinfo`, `action=bdef_formatter`, `action=bdef_codecompletion`, `action=bdef_elementinfo`, `action=bdef_implementationtypevalues`, `action=bdef_interfaces`）：BDEF 工具按 discovery `wbobj/raps` 的 `bdef` 集合与关系模板调用，使用官方 parserinfo/formatter/codecompletion/elementinfo 媒体，接受 `source`/`uri` 或 `path`/`type`。
- **F15**（`adt_cds` `action=srvb_services_list`, `action=srvb_service_info_get`）：读取绑定的服务、OData V2/V4 info URI 与版本，以及 OData 服务元数据（`serviceUrl`、`entitySets`、`navigations`），未发布的 V4 明确拒绝；`srvb_types_list` 属 F12。
- **F16**（`adt_cds` `action=dcl_validation_check`, `action=related_objects_get`）：`dcl_validation_check` 提交 DCL 校验并报告 `SEVERITY`/`SHORT_TEXT`/`LONG_TEXT`；`related_objects_get` 从 CDS 文档读取相关对象列表。
- **F17**（`adt_cds` `action=annotation_definitions_get`, `action=element_mappings_get`, `action=migration_search`, `action=migration_bgruns_get`, `action=migration_logs_get`）：按 discovery scheme/term 与关系模板展开，保留官方 XML，版本未公布时答 `E_NOT_ADVERTISED`。7.50 公布两个不带模板的 `ddic/ddl/elementmappings` 集合；`element_mappings_get kind=strategies` 直接读 `/sap/bc/adt/ddic/ddl/elementmappings/strategies`，与官方 `DdlElementMappingService` 一致（7.50 实测答三个策略）。7.50 未公布注解定义与迁移集合，因此那些动作保持 `E_NOT_ADVERTISED`。

## 7. 增强

本章按 ADT discovery 公布的增强集合逐项记录。一个集合对应一条能力，集合在本版本是否可用写在该能力
自己的版本格与项目符号里。

### 7.1 增强点（ENHS）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| G1 | `enhancements/enhsxsb` | BAdI 定义（`ENHS`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |
| G2 | `enhancements/enhsxs` | 增强点（`ENHS`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ➖ / Bridge ✅ |
| G3 | `enhancements/enhsxs` | 增强点的内容守卫（`ENHS`） | ADT+Bridge | 删除 ADT ➖ / Bridge ✅ | 删除 ADT ➖ / Bridge ✅ |

- **G1**（`adt_enhancement` `action=badi_definition_list`, `action=badi_definition_create`, `action=badi_definition_update`, `action=badi_definition_delete`）：`badi_definition_list` 列出增强点里的 BAdI 定义；`badi_definition_create`/`badi_definition_update`/`badi_definition_delete` 建改删定义，参数 `name`、`spot`、`interface`、`singleUse`、`defaultClass`。接口带 `EXPORTING`/`RETURNING` 时必须是 single-use。删除顺序是先实现、再定义、最后增强点；删不掉时答复给系统原话。**修改是删加建**：框架没有定义的修改操作（`ADD_BADI_DEF` 是新建，名字已在点里时答 `add` subrc 1，7.50 实测）。因此 `badi_definition_update` 先删再按传入值重建，删除那一步在答复里作为 `removedFirst` 给出。BAdI 定义的读走 ADT；两版的创建、修改与删除都经增强框架桥，接口必须包含 `IF_BADI_INTERFACE`（实测：`IF_SERIALIZABLE_OBJECT` 被框架接受但增强点不列出它，`IF_EX_ME_PROCESS_PO_CUST` 成立）。两个写操作都自证：`badi_definition_create` 与 `badi_definition_update` 读回该点的定义清单，给出 `verified` 与 `definitions`。7.50 实测过点文档仍答 `<enhs:badiDefinitions/>`、而框架自己的 `GET_BADI_DEFS( 'A' )` 已有该定义，因此文档为空时 `badi_definition_list` 改读框架清单（`via: bridge`）。`enhsxsb/validation` 在 discovery 里存在，但 0 个 GET、0 个 POST，没有可调用的校验动作。SE19 经典 BAdI 实现没有 ADT 集合，官方客户端也没有入口，本章不含它。【7.50 依据】无资源：7.50 的 discovery 未声明 `enhancements/enhsxsb`，建改删走增强框架，清单读点文档或（当它滞后时）读框架
- **G2**（`adt_enhancement` `action=spot_list`, `action=spot_get`, `action=spot_create`, `action=spot_update`, `action=spot_delete`）：参数 `name`、`packageName`、`shortText`、`transportRequest`；建在可传输包时要带请求（作为 `?corrNr=`），删除只对内容为空的点生效。`spot_create` 以它必须留下的点文档自证（`verified`），删除答复给 `via` 与 `deleted`。`spot_list` 只列 ADT 能服务的 `ENHS/XSB`；`name` 匹配不到时以 `E_NOT_FOUND` 拒绝。`spot_create` 与 `spot_delete` 经增强框架桥，`spot_get` 与 `spot_update` 走 ADT 文档。建完即激活：`ZDEMO_SPOT1` 实测 create、shorttext、save、activate、unlock 全为 0。删除只对内容为空的点生效。`spot_list` 答 404（`Ressource /sap/bc/adt/enhancements/enhsxsb/search existiert nicht`，实测）；`spot_get` 对 HOOK_DEF 类点被 7.50 后端以 500 拒绝（该技术在该版本尚未支持）。`enhsxs/validation` 同样只有路径而没有可调用操作（0 个 GET、0 个 POST）；`enhsxsb/search` 也是 0 / 0，它是 `spot_list` 的实现路径，不单独暴露成动作。【7.50 依据】7.50 的 discovery 公布了 `enhancements/enhsxs`（及其 validation 路径）但不带模板，且 ADT 文档 POST 在该版本触发 `CL_ENH_ADT_ENHS_OBJ_PERSIST` 断言失败，建改删才走增强框架；集合存在并不等于有可用的创建路径。
- **G3**（`adt_enhancement` `action=spot_delete`, `action=implementation_delete`）：删点前先读该点持有的定义，用的就是 `badi_definition_list` 那份清单：文档加框架自己的清单。里面的定义不为空即拒绝，答复 `enhancement spot <name> still holds N BAdI definition(s) [<names>]: delete them first with action=badi_definition_delete`，且**什么都不发**。框架删点时会连内容一起删；7.50 实测，持有定义的增强点被删时每一步都答 0，定义也随之消失。点空了之后删除才执行并自证，答复带 `deleted` 与模块自己的 `data`。删完只剩 `TADIR` 行时，模块的原话会带上，行随后被清。两版的删实现与删点都答在 bridge 的 `ENHANCEMENT.DELETE` 路线上，读回使用 ADT reader。删掉 BAdI 定义点的唯一一条定义时，点本身也会被一起删掉。8.16 实测 `ZDEMO_G1_BADI10`：紧接着的 `spot_get` 答 `E_NOT_FOUND`。因此删头定义后不需要再单独删点。
### 7.2 增强实现（ENHO）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| G4 | `enhancements/enhoxh` | BAdI 实现（`ENHO`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |
| G5 | `enhancements/enhoxhh` | 隐式增强钩子（`ENHO`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |
| G6 | `enhancements/enhsxsb` | BAdI 校验与自定义逻辑注册 | ADT | 校验 ADT ✅<br>注册 ADT ✅<br>注销 ADT ✅ | 校验 ADT ✅<br>注册 ADT ✅<br>注销 ADT ✅ |
- **G4**（`adt_enhancement` `action=implementation_list`, `action=implementation_get`, `action=implementation_create`, `action=implementation_update`, `action=implementation_delete`）：`implementation_create` 建实现并生成类，`implementation_list`/`implementation_get` 读，`implementation_update` 改 `active` 与绑定类，`implementation_delete` 删；8.16 走 `enhoxhb`、7.50 走 `enhoxh`。增强实现的读走 ADT。实现所在的集合随版本迁移：7.50 的 BAdI 实现在 `enhoxh`，8.16 起在 `enhoxhb`；两个集合的 `validation` 都是 0 个 GET、0 个 POST，没有独立的校验动作。两套版本上 `implementation_create`/`_update`/`_delete` 都答在 bridge 模块（`ENHIMPL.CREATE`/`ENHIMPL.UPDATE`/`ENHANCEMENT.DELETE`，答复 `via: bridge`）；7.50 的建走增强框架并生成实现类（`ZDEMO_IMPL2`：生成 `ZCL_IM_ATLAS_IMPL2` 含 13 个方法；用 `ZDEMO_GI_IMPL` 复测各步 subrc 全 0），改是删+加再保存（实测 `ZDEMO_G4_IMPL10`：`active:false` 只有在切换为 false 时跳过激活步骤才生效，否则无条件激活会把元素又激活回去；修好后文档读到 `isActive="false"` 与 `version="inactive"`）。`implementation_delete` 以模块自己的判定为准，`exists` 为 0 即已删。7.50 实测过紧接的一次文档读取仍答得出来，而对象已经删掉；快搜也会留一条 `ENHO/XH` 目录行。那条行在答复的 `directory` 里，并附说明。【7.50 依据】7.50 公布了不带模板的 `enhancements/enhoxh`（`enhoxhb` 是 8.16 的集合），该版本的 `enho` 文档 POST 触发 `CL_ENH_ADT_ENHO_OBJ_PERSIST` 断言失败，创建才走增强框架
- **G5**（`adt_enhancement` `action=hook_options_list`, `action=source_get`, `action=source_save`）：`hook_options` 列可增强位置，`implementation_create`（`program`+`option`+`source`）建，`source_get`/`source_save` 读写主体（`hookId`），`implementation_delete` 删。7.50 没有隐式增强选项列表；实测 `hook_options_list` 对 `RSPARAM` 答 404，工具提示自行给出 `\PR:<程序>\IC:<包含>\SE:END\EI`。建、读、改经增强框架：`implementation_create`（`ZDEMO_HOOK2`：create、shorttext、original、add、save、activate、unlock 全 0，`via: framework`；用 `ZDEMO_GH_HOOK` 加显式 `\PR:ZDEMO_GP_PROG\FO:F\SE:END\EI` 复测，`verified: true`）、`source_get`（列出 hook 1 与主体）、`source_save`（load、modify、save、activate、unlock 全 0，随后 `source_get` 读到写入的主体；`verified` 要等主体与 SE84 看到的那份读回对上才算真，即 `ENHANCEMENT <id>. ... ENDENHANCEMENT.` 包着的主体。此前按行数比较，会把写进去的内容报成未验证；8.16 实测于 `ZDEMO_G5_HOOK10`。删除答在 bridge（`via: bridge`）；8.16 的 `hook_options` 与 `source_get` 走 ADT。`enhoxhh/validation` 同为 0 个 GET、0 个 POST，没有独立的校验动作。8.16 的 `hook_options` 与 `source_get` 走 ADT（本轮实测于 `ZDEMO_G5_PROG10`：列出三个位置，`source_get` 读到主体），而建、改写、删答在 bridge；`hook_options_list` 对一个 `$TMP` 报表答出三个位置（`Form F, Start`、`Form F, End`、`Include …, End`），从这份清单取出的 option 正是 `implementation_create` 随后写入的位置。文档根元素必须是 `{http://www.sap.com/adt/enhancements/enho}enhancement`：换成官方 EMF 模型里的 `scpObject` 会被 400 明确拒绝（“系统期望的是元素 …enhancement”）。【7.50 依据】无资源：`enhoxhh` 在 7.50 不存在，`enho` 文档 POST 在 `enhoxh` 上断言失败，建改走增强框架。基于类的 BAdI 实现自身没有正文：`source_get` 与 `source_save` 答 `E_NOT_FOUND`，点名承载代码的类，并指向 `adt_object_read type=CLAS`。

- **G6**（`adt_enhancement` `action=badi_validation_check`, `action=custom_logic_check`, `action=custom_logic_register`, `action=custom_logic_deregister`）：`badi_validation_check` 提交 BAdI 校验并解析 checkMessage/AS 状态；自定义逻辑动作按 BAdI 文档的 `badiCustomLogicCheck`/`badiCustomLogicRegistration` 链接调用，注册/注销写动作要求写策略与传输请求；未在真实系统执行写动作。

## 8. 传输请求

### 8.1 传输请求

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| H1 | `cts/transportrequests` | 传输请求与任务 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| H2 | `cts/transportrequests` | 传输请求的创建、属性与目标 | ADT+Bridge | 创建 ADT ✅<br>读取 ADT ➖ / Bridge ✅ | 创建 ADT ✅<br>读取 ADT ✅ |
| H3 | `cts/transportrequests` | 传输请求 | ADT | 读取 ADT ✅<br>检查 ADT ✅ | 读取 ADT ✅<br>检查 ADT ✅ |
| H4 | `cts/transportrequests` | 传输请求释放 | ADT+Bridge | 释放 ADT ➖ / Bridge ✅<br>删除 ADT ✅ | 释放 ADT ✅<br>删除 ADT ✅ |
| H5 | `cts/facets` | 传输 facets | ADT | facets ADT ✅ | facets ADT ✅ |
| H6 | `cts/transportrequests` | 批量传输检查、统一 diff 与硬发布 | ADT | 批量 ADT ✅<br>diff ADT ✅<br>发布 ADT ✅ | 批量 ADT ✅<br>diff ADT ✅<br>发布 ADT ✅ |
| H7 | `cts/solman` | Solution Manager 集成 | ADT | capabilities ADT ✅<br>check ADT ✅<br>config ADT ✅<br>approval ADT ✅ | capabilities ADT ✅<br>check ADT ✅<br>config ADT ✅<br>approval ADT ✅ |
- **H1**（`adt_transport` `action=list`, `action=get`）：`list` 按 `query`、`user`、日期与 `requestStatus` 过滤，`action=get` 给某请求的任务与对象。`requestStatus` 取官方值（`D` 可修改、`P` 待释放、`O` 释放中、`R` 已释放），过滤的是**每一行自己的**状态：可修改的请求下可以有已释放的任务，这些任务不列出；挂在他人请求下的任务带 `parent`，父请求不在结果里时补 `parentStatus`。发布未公布传输搜索模板时列表改读组织器树；树为空或 `query` 无命中则经共享预览回退（先 freestyle，7.50 的 freestyle 拒绝 `WHERE` 时走 DDIC 实体路由）读目录表 `E070`，因此 7.50 会给出结果，而不是报 `the data preview answered 400`。
- **H2**（`adt_transport` `action=create`, `action=attributes_get`, `action=targets_list`, `action=projects_list`）：`create` 建请求（`description`、`requestType`、`target`、`transportLayer`、`packageName`、`user`）并读回任务，未给层时用该包的传输层；`attributes`/`targets`/`projects` 给属性、目标与项目的值帮助；7.50 未公布这些模板，同一批值由 ADT 的 DDIC 预览从组织器自己的表读（`TMSCSYS` 目标、`E070A` 用过的属性、`CTSPROJECT` 项目），属性清单因该版本没有登记表而只有用过的那些，答复带 `notes` 说明。创建后必须能读到任务，读不到就报 `E_CHECK_FAILED` 并撤掉那个空请求，不当作创建成功。`SCTS_ADT_MSG 009`（请求已锁定）时会丢弃本会话再重投一次，答案带 `sessionDropped`。【7.50 依据】无资源：`cts/transportrequests` 在，但 7.50 不声明任何 attribute valuehelp 模板（只声明 `{?targets}`）
- **H3**（`adt_transport` `action=diff_get`, `action=check`）：`diff_get` 逐个比较请求里的对象与当前工作区给 `changed`，`check` 判某对象是否需要请求（`needsRequest`、`result`、`packageOfObject`）。
- **H4**（`adt_transport` `action=release`, `action=delete`）：`release` 释放请求（`releaseTasks` 决定先放任务），`delete` 删请求；两者结束后本会话都会被丢弃，否则紧随其后的 `create` 会答请求已锁定（`SCTS_ADT_MSG 009`）。请求下还有未释放任务时请求被拒（`referenced task <id> is not released`，8.16 实测），此时先释放这些任务再重放请求，答复的 `tasksReleasedFirst` 列出它们；带失败 reporter 的 2xx 不会挡住后续兜底；对象锁走 `relwithignlock`，释放资源只给 GUI 导航时走系统内释放。`SCTS_ADT_MSG 009`（`请求的对象 E_TRKORR 当前由用户 <user> 锁定`）会丢弃本会话并重发一次，锁属于别的连接时答复保持 `ok: false` 并带系统原话，不再循环重试；该条目要在 SM12 清理。ADT 释放被拒时还会再问一次系统内释放，并把它的答复放进 `bridgeMessage`。8.16 实测：该作业答 `SCTS_ADT_MSG 009`，而 `TRINT_RELEASE_REQUEST` 说的是真原因，`TP 608 无法启动传输控制程序 tp`，细节 `CPIC-CALL: 'ThSAPCMRCV' no data received`；只看第一句的人会去找一个 SM12 里根本不存在的锁。判定只看信封携带的 T100 身份（`msgid`/`msgno`），不看句子，因为句子按登录语言本地化；消息号去前导零比较（`9` == `009`），`delete` 按同一身份判。已经挂了对象行的请求不可删，改用 `release`。释放后导出可能单独失败：答复 `ok: true` 与 `exportError` 并存，表示请求已释放、导出未完成。7.50 的释放资源只回 SAP GUI 导航，bridge 关闭时答 `E_OBJECT_NOT_READY`；删除在 7.50 可用。`action=delete` 默认关闭，需要配置打开 `policy.capabilities.allowDeleteTransport`；`action=release` 需要 `allowReleaseTransport`。【7.50 依据】无资源：7.50 没有 release 模板，释放请求答的是 SAP GUI 导航 `/sap/bc/adt/vit/tm/releasejobs/…?tmNavigationId=…`，且 discovery 里没有任何 `tm/*` 集合

- **H5**（`adt_transport` `action=facets`）：`facets` 按 discovery `cts/facets` 资源（官方 coreFacets 回退）读取并解析 facets 文档。实测：`facets` 两系统均可答。请求 `objectkeys` 动作已删除：实测两系统都无法有效提供（8.16 答 400 `I::000`，7.50 答空/截断文档）。
- **H6**（`adt_transport` `action=check` `objects`, `action=diff_get`；硬发布字段）：`check` 支持 `checkObjects` 并返回逐对象 verdict 与 `okCount`/`recordingCount`；`diff_get` 输出 `unifiedDiff`/`hunks`、`cursor`/`pageSize` 分批与真实字节裁剪；release 带 `worklistId`、`releaseTimestamp`、`releaseObjLock`。N19 实测：批量检查在 8.16 可答（单对象检查见 H3，两系统实测）；统一 diff、分页与硬发布请求未执行，也未创建或释放任何请求。
- **H7**（`adt_transport` `action=solman_capabilities_get`, `action=solman_check_run`, `action=solman_config_get`, `action=solman_approval_request`）：检查 Solution Manager 能力，提交 `cts.solman.checkobjects.v1+xml` 并解析冲突/问题/可审批对象，读取 feature 配置，并在写策略与传输检查后提交 `cts.solman.approvals.v1+xml`。实测：`solman_capabilities_get` 两系统均可答；其余三个未在真实系统运行。

## 9. 质量

### 9.1 ABAP 测试驾驶舱

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| I1 | `atc/worklists` | ABAP Test Cockpit | ADT | 运行 ADT ✅<br>读取 ADT ✅ | 运行 ADT ✅<br>读取 ADT ✅ |
| I2 | `atc/autoqf/worklist` | ATC 快速修正 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |
| I3 | `quickfixes/evaluation` | 持久快速修正 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **I1**（`adt_atc` `action=run`, `action=result_get`, `action=finding_get`, `action=variants_list`）：`run` 跑检查变体（`objects`、`checkVariant`），`result` 给优先级计数，`finding` 给单条详情，`quickfixes` 问可自动修哪些，`variants_list` 列变体；判定按 `checkId`/`messageId`。实测：`variants_list` 在 7.50 答 191 个变体、在 8.16 答 221 个，`total` 与它返回的那页名称并列给出。一次运行的 `aggregates` 只取 `title` 是本调用所查对象之一的结果：用户的结果清单是历史，拿最新一行会让运行答出别的对象的汇总（8.16 实测）。
- **I2**（`adt_atc` `action=quickfixes_list`）：对不提供自动修正的检查，`autoQuickfixProposal` 答空文档（finding 的 `quickfixFlags` 全为 false），属正常应答；提案文档按 `checkMessages`（检查消息原文）与 `selections`（`id`、`title`、所属 finding 的 `findingUri`）给出，原始文档另在 `raw` 里；7.50 对该集合答 404（`E_CAPABILITY_MISSING`）。【7.50 依据】无资源：7.50 的 discovery 未声明 `atc/autoqf/worklist`（ATC 本身有 `atc/runs`、`atc/results`、`atc/worklists`，快速修复工作清单没有）
- **I3**（`adt_atc` `action=quickfix_get`, `action=quickfix_apply`）：`quickfix` 问该客户端在这个对象上提供哪些快速修正，必输 `markerIds`（finding 的 `quickfixInfo`）与 `markerUri`（finding 的 `location`，带 `#start=行,列`；服务端据此建扫描结果，缺了会以 `OBJECTS_OBJREF_NOT_ASSIGNED` 拒绝）；每条给自身 `uri`、`type`、`name`、`description`、可选的 `userContent` 与被影响的 `affectedObjects`；`markerIdIsFilter` 默认 `false`，`filter` 是服务端文本过滤，`maxResults` 截断候选。`quickfix_apply` 用候选的 `uri`、同一份源码与同一 `markerUri` 求提案，答 `deltas`（每条的 `uri` 含 `#start=...;end=...`、`type`、`name` 与改后 `content`）与 `messages`；两个动作都不写回任何对象。7.50 实测（`ZDEMO_QF1` 里一句 `SELECT *`，`PERFORMANCE_DB` 变体检出 1 条）：`quickfixes/evaluation` 的评估文档被接受（`documentAccepted: true`），但该版本对这条 finding 不产生候选（`count: 0`）；批量提案接口对同一条 finding 答 404「未找到合适资源」，即没有提案，而不是资源缺失，因此 `quickfix_apply` 在该版本没有可写的候选。

### 9.2 ABAP Unit 与覆盖率

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| I4 | `abapunit/testruns` | ABAP Unit | ADT | 运行 ADT ✅ | 运行 ADT ✅ |
| I5 | `abapunit/testruns` | ABAP Unit 运行的语句覆盖率 | ADT | 覆盖率 ADT ✅ | 覆盖率 ADT ✅ |

- **I4**（`adt_quality` `action=unit_run`）：跑测试给 `methods`/`passed`/`failed`、断言值与源码行；`riskLevels` 选风险级别，`objects` 一次跑多个，每个条目自带类型：用 `objects` 的调用不需要顶层 `type`，用 `name` 的则两者都要。跑成功但一条测试都没选中时是 `empty: true` 加一条 `note`，`note` 列出三种实测原因（没有 `testclasses` 包含、包含里没有声明 `FOR TESTING` 的本地类、测试全被 `riskLevels` 排除），不算失败。7.50 实测：调用被接受并答 `empty: true`，实测原因是系统设置而不是包含。同一个类带着已激活的 `testclasses` 包含仍然一条不选，而 `coverage_run` 的 alert 明写“Execution of unit tests is prohibited by the system settings”。包含只在创建时能加（`adt_object_create` 的 `testClasses: true`），写了却没激活是第二种实测原因。8.16 的客户端设置答 `clientMaxRiskLevel: harmless`，`note` 说明危险与关键级别没有跑。
- **I5**（`adt_quality` `action=coverage_run`）：跑同一批测试并取度量，给每个包含的语句、分支与过程计数器，`statements.executed`/`total` 与 `statementCoverage` 是主要结论。该版本执行被关闭时，集合照样答一份度量。7.50 实测：`alerts` 带一条警告「Execution of unit tests is prohibited by the system settings」，所有计数器都是 `executed: 0`（桥类 5,428 条语句、2,165 个分支、155 个过程）。这是一份「什么都没执行」的真实覆盖率文档，不是功能缺失。

### 9.3 清理与格式化

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| I6 | `abapsource/cleanup/source` | ABAP 源码清理 | ADT | 清理 ADT ✅ | 清理 ADT ✅ |
| I7 | `abapsource/prettyprinter` | 源码上的 ABAP 美化器 | ADT | 格式化 ADT ✅ | 格式化 ADT ✅ |

- **I6**（`adt_quality` `action=cleanup_run`）：读取工作区（有未激活草稿时读草稿），删除源码中未被使用的变量（静态声明；内联 `DATA(...)` 不在其列），`changed: true` 时行数写进 `inputLines`/`outputLines`；`readFrom` 说明读的是哪一版，不存储任何内容（`note` 提示用 `adt_object_write` 写回）。在 1.25 万行的桥类上实测：7.50 答 `changed: false`（没找到可删的），8.16 答 `changed: true`；两个版本都约五秒，有草稿时 `readFrom` 为 `workingArea`。
- **I7**（`adt_format`）：经 `/sap/bc/adt/abapsource/prettyprinter` 返回格式化后的源码；判据是服务确实答了格式化结果（`changed: true`），换行与大小写风格随版本而异，`outputLines` 是答复的行数。`type` + `name` 格式化对象的**活动**源码（`path` 说明读的是什么），`source` 格式化调用方手里的文本，`sourceFile` 被拒绝，因为服务端读不到调用方的磁盘。`maxBytes` 下限是 1,000：更小的值在发请求前就被拒绝，答到上限时 `nextAction` 给出完整结果需要的字节数。两个版本实测（1.25 万行的桥类）：`changed: true`，约 12,550 行返回；同一个类在 7.50 回来是大写关键字、在 8.16 是小写，那是美化器自己的设置，不是服务差异。

## 10. 运行时诊断

### 10.1 转储

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| J1 | `runtime/traces/abaptraces` | 短转储（ST22） | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **J1**（`adt_dump` `action=list`, `action=get`）：`list` 给转储（`user`、`error`、`program`、`maxResults`），`get` 给种类、程序与出错位置；`list` 读 `/runtime/dumps` 的 Atom feed，单条文档只有 8.16 有，7.50 经 SNAP 帮手读同一类信息。feed 一次只答一页。`from` 与 `to` 是 feed 自己的分页界，答复给 `page`（`first` 或 `complete`）与 `nextTo`，即下一页的 `to`。`total` 是该页条数，不是全库条数；`to` 含边界，边界那一行会作为下一页首行再次出现。实测：7.50 答 `TIME_OUT` 与 `SAPSQL_DATA_LOSS` 两类转储，8.16 答三条 `GEN_COMPILE_TASK_FAILED` 并带各自的 `published` 时间。

### 10.2 跟踪

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| J2 | `runtime/traces/abaptraces` | ABAP 跟踪（ST12） | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **J2**（`adt_trace` `action=list`, `action=hitlist_get`）：`list` 列跟踪文件（`user`、`maxResults`），`hitlist` 按 `gross`/`net`/`procedural`/`count` 排序给出调用、方法与占比。实测：`list` 在返回的那页旁给出 `total`（8.16 为 8 中返回 3），每行带 `abapMs`、`databaseMs` 与第二个动作要读的 `hitList` uri。

### 10.3 动态日志点（DLP）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| J3 | `dlp/logpoints` | 动态日志点（DLP） | ADT | 读取 ADT ➖<br>写入 ADT ➖<br>日志 ADT ➖ | 读取 ADT ✅<br>写入 ADT ✅<br>日志 ADT ✅ |

- **J3**（`adt_logpoint` `action=list`, `action=get`, `action=check`, `action=servers_list`, `action=logs_list`, `action=logs_get`；`adt_logpoint_write` `action=create`, `action=update`, `action=deactivate`, `action=logs_reset`；`adt_logpoint_delete` `action=delete`, `action=logs_delete`）：`list` 读客户端持有的日志点（`adtUri`、`user`、`usageType`、`forceRtmUpdate` 过滤，无过滤时读全量文档），`get` 读单个文档并给出 ETag，`check` 问某个源位置能否设日志点；`create` 建好后按答复的 `Location` 读回；`update` 先读再改再写再读回；`delete` 删后确认 404；`deactivate` 按官方客户端的做法把 `activation@state` 置为 `D` 写回；`servers_list` 让应用服务器刷新日志缓冲。`create` 补齐官方默认值（`retentionTimeInDays=7`、`rollareaCounter=100`、usage 码 `D`），`activate: true` 时 `activeUntil` 默认取一天后；`expiresAt` 映射到 `activation@activeUntil`，绝不在 create 时写 `definition@expiresAt`，因为 8.16 实测后者会让服务端答 `Comparison error`。当日志点文档公布 `http://www.sap.com/adt/relations/dlp/logkeys` 链接时，`logs_list`/`logs_get` 读取日志键与字段；新建未激活或从未触发的日志点不带该链接，直接答 `E_NOT_ADVERTISED`（实测）。`logs_reset` 新建日志点并删除旧路径（8.16 实测通过）；`logs_delete` 在重复日志点名称确认后删除已记录日志。契约取自 `com.sap.adt.logpoint` 的 `logpoint.xsd` 与 `IAdtLogpointService`：命名空间 `.../categories/dynamiclogpoints`，媒体类型 `dlp.logpoint+xml`、`dlp.logpointlist+xml`、`dlp.logpointlistfull+xml`、`dlp.locationcheck+xml`、`dlp.logservers+xml`。7.50 未公布任何 `/sap/bc/adt/dlp` 集合，所有动作都要求发布该集合的版本；`list` 与 `get` 在那里答 `E_NOT_ADVERTISED`。日志记录通过 `logs_list`、`logs_get`、`logs_delete` 建模；8.16 实测已走过 create/update/deactivate/logs_reset/delete 与 list/get。`logs_list`/`logs_get` 需要文档公布 `http://www.sap.com/adt/relations/dlp/logkeys` 链接，新建未激活或从未触发的日志点不带该链接，因此发请求前即答 `E_NOT_ADVERTISED`（实测）。实测：从未建过日志点的客户端在 8.16 走 ADT 答 `count: 0` 且 `via: adt`；7.50 因未公布 DLP 集合答 `E_NOT_ADVERTISED`。【7.50 依据】无资源：7.50 的 discovery 未声明 `dlp/logpoints`

### 10.4 应用日志

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| J4 | `datapreview` | 应用日志（SLG1） | ADT+Bridge | 对象 ADT ✅<br>日志头 ADT ✅<br>消息 ADT ➖ / Bridge ✅ | 对象 ADT ✅<br>日志头 ADT ✅<br>消息 ADT ➖ / Bridge ✅ |

- **J4**（`adt_application_log` `action=logs_list`, `action=messages_list`, `action=objects_list`）：`objects_list` 经字典数据预览把 SLG0 目录读成两张平表（`BALOBJ` 对象、`BALSUB` 子对象），模式过滤由服务器完成（8.16 答五行目录，7.50 同一份清单）；`logs_list` 在提供自由式预览的版本上读头表 `BALHDR`，否则走 ADT 的 DDIC 预览路由（`ddic-statement`），取回后在客户端按日期/时间倒序并应用 `maxResults`；`messages_list` 经已发布的日志 API 读一条日志的消息（`BAL_DB_LOAD`，再以 `i_read_texts = abap_true` 调 `BAL_LOG_READ`），走 `BUSINESSLOG.MESSAGES` 模块，因为 `BALDAT` 是 SQL 与预览都打不开的簇表。过滤参数为 `object`、`subobject`、`externalNumber`、`user`、`fromDate`、`toDate`、`onlyWithErrors` 与 `maxResults`，`logHandle` 指定要读消息的那条日志；三个动作都要求 `data_preview`。

## 11. 数据

### 11.1 数据预览

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| K1 | `datapreview` | 数据预览 | ADT | 读取 ADT ✅<br>colmetadata ADT ✅<br>colcount ADT ➖<br>associations ADT ✅ | 读取 ADT ✅<br>colmetadata ADT ✅<br>colcount ADT ✅<br>associations ADT ✅ |
| K2 | `datapreview/freestyle` | 自由式数据预览 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| K3 | `datapreview` | 按 DDL 源名预览 CDS 视图数据 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **K1**（`adt_data_preview`）：`source=ddic` 时经 `POST /datapreview/ddic` 按实体名答列与行，即使 discovery 公布了 `metadata` 模板，请求体也发 `SELECT * FROM <entity>`；纯 GET 该模板在两个版本都答 `400 table/view not found` 且实体名为空（实测），与官方 `DPQueryExecutor` 总是 POST 查询一致；`rowNumber` 是调用方上限，服务自身会多答一行，服务端把答复截到上限。新增动作 `colmetadata`、`colcount`、`associations` 使用 discovery 关系模板；8.16 实测三者均可答，7.50 实测 `colmetadata`/`associations` 可答，而 `colcount` 被该版本以名称校验错误拒绝（`名称只能由字符 ...`，对 `T000` 同样如此）。<br>带 `filter` 时走自由式路由，语句是 `SELECT <columns> FROM <entity> WHERE <filter>`。自由式路由拒绝该语句时，改用 `POST /datapreview/ddic` 并在请求体发同一条完整 `SELECT` 重试（7.50 实测：那边的 freestyle 只执行聚合语句）；该兜底答复为 `route: ddic-statement` 并带说明，只有重试也被拒时才返回自由式路由的原话。只给 `columns` 不给 `filter` 时仍走实体路由，答复在这里按这些列投影，缺少的列以实体列名拒绝。发生过修补的答复带 `rewritten` 与 `note`，并在 `statement` 里给出拼出的语句。服务答了 `totalRows` / `queryExecutionTime` 时原样返回；`rowNumber` 限制的是返回行数，不是扫描行数。预览请求使用 `preview.timeoutMs`（默认 120 秒）。`source=cds` 按 DDL 源名读同一份行文档。
- **K2**（`adt_data_sql`）：执行单条只读 `SELECT`；写语句由 `policy.sqlKeywords` 在发出前拒绝。语句先归一化：末尾 `;`、自带的 `INTO` 目标与 `UP TO n ROWS` 在发出前摘掉（后者的数字变成实际上限）。写 `TOP n`（含 `TOP (n)`、`SELECT DISTINCT TOP n`）的语句在任何请求之前就以 `E_ARGUMENTS` 拒绝：ABAP Open SQL 没有 `TOP`，行数上限由 `rowNumber` 参数给，拒绝里点名它。答复带 `rewritten`（数组，按应用顺序：`semicolon`、`into`、`up-to`、`paren`、`select-list`、`select-list-entity`）与说明改动内容的 `note`，未改写时两者都不出现；试过多个候选时带 `attempts`（候选 + 状态），`rowNumber` 是实际用的上限。那个版本无论怎么写都跑不了时（聚合、`WITH`、超过它所嵌那一行 255 字符）答 `E_SQL_UNSUPPORTED`，并列出试过的候选。语句长度、列名与括号的写法口径见第 14 章。裸 `SELECT <columns> FROM <entity>`（实体之后没有子句，允许 `*`）经 `POST /datapreview/ddic` 走 `route: ddic`：该路由在所有版本都执行普通 SQL（包括 freestyle 只执行 `GROUP BY` 的 7.50），答复在这里按请求的列投影，select list 列名走同一套字典修补。带子句的语句走 freestyle：实测 8.16 对其原样作答（`route: freestyle`，没有 `rewritten`）并遵守 `rowNumber`（`executedQuery` 里带 `UP TO n ROWS`）；freestyle 拒绝一条只指向单个实体的语句时，同一条只读 `SELECT` 在 `POST /datapreview/ddic` 上重试（`route: ddic-statement`，带说明）。这次重试也被拒时，两句拒绝一起返回：DDIC 路由的句子在前、freestyle 的句子在后；但字典已证明缺失的 select list 列名（`X is not a column of <实体>`，随 `details.unknown` 与 `details.columns` 给出）以及本服务自己的拒绝（超过预览单行上限）保持原样。实测 7.50：带 `WHERE` 的语句被 freestyle 以该版本的名称字符句子拒绝，句子点不出列名，因此它不能压过缺失列或 DDIC 的拒绝。
- **K3**（`adt_data_preview` `source=cds`）：经 `POST /datapreview/cds`（参数 `ddlSourceName`）读 DDL 源并答列与行，路由字段为 `route: cds`。

## 12. Bridge（RFC 桥）

### 12.1 经典屏幕（dynpro）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| L1 | `features/bridge/dispatch` | 经典屏幕（dynpro） | Bridge | 读取 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅ |

- **L1**（`adt_screen` `action=list`, `action=read`, `action=create`, `action=update`, `action=delete`）：经典屏幕（dynpro）的增删改查：`create` 在程序上建屏幕（编号、类型、尺寸、字段与流程逻辑）并读回；`read` 给字段与流程逻辑；`update` 读现状后按调用方给出的字段、流程、尺寸与描述整屏写回，未给出的沿用现状；`delete` 删屏幕，`list` 给剩余屏幕。`create`/`update` 成功后立即激活；未激活的屏幕留在未激活清单里，可用 `adt_object_activate type=DYNP`（写 `程序/0100`）单独激活。字段的 `type` 是画板自己维护的类型，即域 `SCRNTYPE`：`TEXT`、`TEMPLATE`、`RADIO`、`CHECK`、`FRAME`、`FRAME_TMPL`、`PUSH`、`PUSH_TMPL`、`INFOBUTTON` 与 `OKCODE`。其它值在发请求前就被拒绝，并列出这十个名字，因为画板只答 `XI 111` 与 subrc 6，且只报它不接受的那一个值；7.50 用 `INPUT` 实测。类别为 `OKCODE` 的行会被丢弃：画板自己写 ok-code 字段，`action=read` 把那个字段报成无名字的行，因此经 `read` 转一圈回来的模型照样能写回。7.50 连屏幕清单都要经 in-system API，bridge 关闭时整行不可用；8.16 的清单走数据预览，屏幕读写与建删经 in-system API（`service-inactive`）。**任何 action 都不收 `transportRequest`**：dynpro 随程序一起传走，由程序所在的请求承载。两个版本实测：一个带 TEXT、TEMPLATE 与 PUSH 字段的屏幕建好、读回四行（第四行是画板自己的 ok-code 行）、只用描述做 `update` 改名、列出并删除，每次调用不到一秒。写入的答复还给出 `version`，即系统的 `VERSION` facet（`ACTIVE` 或 `INACTIVE`）。发布该资源的版本（8.16）取自 `/sap/bc/adt/repository/informationsystem/objectproperties/values{?uri}`；不发布的版本（7.50）取自 `/sap/bc/adt/activation/inactiveobjects`；未激活时再给 `inactive` 与 `nextAction`。屏幕写入两版都答 `version: ACTIVE`，因为 `RPY_DYNPRO_INSERT` 自己就激活了 dynpro。

### 12.2 GUI 状态与标题（CUA）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| L2 | `features/bridge/dispatch` | GUI 状态（CUA） | Bridge | 读取 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅ |
| L3 | `features/bridge/dispatch` | GUI 标题（CUA） | Bridge | 读取 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅ |

- **L2**（`adt_gui_status` `action=list`, `action=read`, `action=create`, `action=update`, `action=delete`, `action=copy`, `action=function_read`, `action=function_delete`）：GUI 状态的增删改查与复制：`list`/`read` 给描述、modal 标志与功能码；`function_read` 追踪一个功能码所在的每一行（赋值、工具栏节点、热键、文本），`function_delete` 把这一串整条删掉；`create`/`update`/`delete` 改整份 CUA 并激活；`update` 未给出的描述与 modal 沿用当前值，`removeFunctions` 删功能码；`copy` 在同一程序内或跨程序复制状态，并可追加功能码；`status` 指定源状态，`targetStatus` 指定副本的名字（`program` 是接收副本的程序）。**副本的含义，两个版本实测。** 在同一程序内，副本是把状态**加**到已有文档上，其它状态一行不动：S1 到 S2 再到 S3 得到三个状态，各有自己的赋值行，并按 SE41 的做法共用源状态的工具栏与功能键文档；写到另一个程序时整份文档随行，因为该状态用到的工具栏行、功能与赋值行在那个程序里也必须存在，目标原有的内容被替换。同程序同名复制被拒绝（`a copy inside one program needs a targetStatus of its own`），整份文档复制到自己同样被拒绝。源里没有那个状态时答 subrc 9 `the source carries no GUI status of that name`，而不是一个什么都没写的成功。每个写入都答 `version`（系统的 `VERSION` facet，`ACTIVE` 或 `INACTIVE`）与 `inactive`。两个版本实测：状态写入会把程序留成 `INACTIVE`。CUA 存好了、load 也生成了，但运行时要看它，仍须用 `adt_object_activate type=PROG` 激活该程序。读操作不问系统，不多花一轮往返。`create`/`update` 的 `counts.buttons` 是工具栏按钮数，`readBack.appToolbar` 给每个按钮的位置、功能码与文本号。`adt_object_activate type=CUAD`（给程序名）可单独激活。两版都经 in-system API（CUA 读写），bridge 关闭时答 `E_CAPABILITY_DISABLED`（`service-inactive`）。【依据】无 ADT 资源：GUI 状态（CUA）在任何版本都没有 ADT 集合，本行是 Bridge 行，版本格写 `ADT ➖ / Bridge ✅`
- **L3**（`adt_gui_title` `action=list`, `action=read`, `action=create`, `action=update`, `action=delete`）：GUI 标题的增删改查：`list`/`read` 给标题码与文本，`create`/`update`/`delete` 与状态共用同一 CUA 读写模块；`update` 未给出文本时沿用当前值。标题与状态同在 CUA 文档里，同样经 `WORKBENCH.ACTIVATE` 激活（`adt_object_activate type=CUAD`）。两个版本实测：`create` 写入标题，`read` 回答码与文本，`delete` 删除它；不存在的标题答 subrc 4 与 `the GUI title does not exist`，是干净答复而非错误。两版都经 in-system API（CUA 读写），bridge 关闭时答 `E_CAPABILITY_DISABLED`（`service-inactive`）。【依据】无 ADT 资源：GUI 标题（CUA）在任何版本都没有 ADT 集合，本行是 Bridge 行

### 12.3 SmartForm

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| L4 | `features/bridge/dispatch` | SmartForm | Bridge | 读取 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅ |
| L5 | `features/bridge/dispatch` | 智能样式（Smart Style） | Bridge | 读取 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅ |

- **L4**（`adt_smartform` `action=function_module_get`, `action=xml_get`, `action=activate`, `action=save`, `action=delete`; `adt_object_activate` `type=SSFO`）：`function_module_get` 给打印函数模块名，`xml_get` 取 Form Builder XML（`start`/`maxChars` 分页），`save` 从 XML 建 `$TMP` 表单（`overwrite`、`activate`），`activate` 单独生成打印函数模块，`delete` 删表单与其目录项。表单没有 ADT 激活资源：`adt_object_activate type=SSFO` 与 `action=activate` 是同一件事；存储为未激活的表单没有可生成的激活版，答复会直说。不存在的表单是拒绝，而不是空文档。读取无论如何都答一份文档，其字段中 `xmlSubrc` 为 2、`fmSubrc` 为 1（7.50 实测），两个动作都把它变成 `reading SmartForm … failed (xmlSubrc 2): the form does not exist on …, or the user cannot read it`。`adt_object_read type=SSFO` 答 XML 文档，`adt_object_delete type=SSFO` 等价于 `action=delete`。两版都经 in-system API（SmartForm 读写），bridge 关闭时答 `E_CAPABILITY_DISABLED`（`service-inactive`）。
- **L5**（`adt_smartform` `action=style_get`, `action=style_save`, `action=style_delete`）：样式的增删改查：`style_get` 给抬头、段落、字符串与制表位四张表组成的 asXML；`style_save` 解析同一份 XML 并写入（默认非活动版，`activate: true` 写后激活，`overwrite: true` 才覆盖已存在的 `$TMP` 样式）；`style_activate` 单独激活一份已存在但未激活的样式；`style_delete` 删样式并撤掉目录项。两版都经 in-system API（Smart Style 读写），bridge 关闭时答 `E_CAPABILITY_DISABLED`（`service-inactive`）。【依据】无 ADT 资源：Smart Style 在任何版本都没有 ADT 集合，本行是 Bridge 行

### 12.4 事务码（SE93）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| L6 | `features/bridge/dispatch` | 事务码 | Bridge | 读取 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅ |

- **L6**（`adt_transaction` `action=list`, `action=read`, `action=create`, `action=update`, `action=delete`）：参数：`transaction`、`description`、`transactionType`（`R` 报表 / `D` 对话框 / `P` 参数）、`program`、`screen`、`calledTransaction`、`packageName`、`transportRequest`、`query`、`maxResults`。`list` 按 `query` 列码与文本；`read` 给类型、程序、屏幕、文本与包；`create`/`update` 建改成三类事务，未给出的程序、屏幕、类型、文本与包沿用现状（update 先读当前行再合并：模块对未给的包会写自己的默认值 `$TMP`，首次实测就把事务码挪出了原包）；`delete` 删，不存在时按幂等成功答复；`adt_object_delete type=TRAN` 走同一删除。`$TMP` 的写删不需要请求，其它包需要 `transportRequest`，未给号时答复带 `transportIgnored`。两个版本实测：`create` 以报表事务写入 `ZL1`，`read` 回答类型、程序、屏幕与文本，只给描述的 `update` 保留类型与程序（读回是新文本），`delete` 删除它。写入的答复给出 `version`（`ACTIVE`/`INACTIVE`：发布该 facet 的版本取自它，否则取自未激活清单）；两版实测都是 `ACTIVE`，因为模块自己就激活了事务码。两版都经 in-system API（事务码读写），bridge 关闭时答 `E_CAPABILITY_DISABLED`（`service-inactive`）。【依据】无 ADT 资源：事务码在任何版本都没有 ADT 集合，本行是 Bridge 行
### 12.5 SMW0 MIME 对象

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| L7 | `features/bridge/dispatch` | SMW0 MIME 对象（`W3MI`） | Bridge | 读取 ADT ➖ / Bridge ✅<br>更新 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅<br>更新 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |

- **L7**（`adt_smw0` `action=info`, `action=download`; `adt_smw0_write` `action=upload`; `adt_smw0_delete` `action=delete`）：SMW0 MIME 对象，`RELID` 固定为 `MI`：`info` 返回 `objid`、`relid`、`filesize`、`mimetype`、`filename`、`extension`、`text`、`devclass` 与 `version`；`download` 把原始字节按 base64 分块返回，或写入 `localPath`；`upload` 从 `contentBase64`、`contentChunks` 或 `localPath` 新建或替换内容与元数据，`filename` 默认取 `objid`，`packageName` 默认沿用已有包或 `$TMP`，可传输包必须提供 `transportRequest`；`delete` 必须用 `confirm` 重复 `objid`。除 `MI` 之外的 `relid` 在调用桥之前就被拒绝。写操作受策略写门、`writeObjects`/`writePackages`、`requireConfirm` 与传输守卫约束。`delete` 删除内容与参数；可传输对象的 `TADIR` 行与 `E071` 条目要到请求释放后才消失（SAP 标准行为），答复会写明这一点。两个版本经桥实测：元数据一致、下载字节与上传字节相同、上传/更新/删除可往返；SMW0 MIME 对象没有 ADT 资源，因此本行是 Bridge 行，不计入 ADT 测量。bridge 关闭时工具答 `E_CAPABILITY_DISABLED`（`service-inactive`）。
## 13. ABAP Cloud

### 13.1 ABAP Cloud 契约

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| M1 | `apireleases` | ABAP Cloud 就绪性与 API 发布契约 | ADT+Bridge | 读取 ADT ➖ / Bridge ✅ | 读取 ADT ✅ |

- **M1**（`adt_cloud` `action=readiness_get`, `action=state_get`）：`readiness` 给能否用于 Cloud（`type`、`name`、`runAtc`）与阻碍项，`state` 给 API 发布契约的 CRUD 与 `supportedcontracts`；7.50 无 API 发布服务，`state` 退到分类。8.16 实测：契约表答 200，58 个契约与系统的全部 C2 对象；7.50 答 404 并说明该系统不开放 API 发布管理，因此 `contractCount` 为 0、`object.via` 为 `classification`。此时的 `releaseState` 是分类值，不是契约。【7.50 依据】无资源：7.50 的 discovery 未声明 `apireleases`

## 14. 专题：预览语句的口径与改写

`adt_data_sql` 与 `adt_data_preview` 带 `filter` 的那条路都先尝试 `/sap/bc/adt/datapreview/freestyle`。
什么能到达这个端点，在发出请求之前一次判定；freestyle 拒绝后改用 `POST /datapreview/ddic` 发送一条完整 `SELECT`；
两个路由各自怎么被版本处理，是本章余下的内容。

### 14.1 后端差异

- 实体路由（`POST /datapreview/ddic`）按实体名执行普通 SQL：客户端总是在请求体发送一条完整语句。官方
  `DPQueryExecutor` 总是 POST 查询，纯 GET 该模板在两个版本都答 `400 table/view not found` 且实体名为空
  （实测）；`adt_data_preview` 不带 `filter` 时发 `SELECT * FROM <entity>` 取表或视图的前几行，`adt_data_sql`
  对裸 `SELECT <columns> FROM <entity>` 也用它，并在服务端按请求的列投影（select list 列名走同一套字典修补）。
  带完整 `SELECT` 请求体也是 freestyle 拒绝时的兜底，答复为 `route: ddic-statement`；255 字符单行限制属于
  freestyle 路由，不属于这里。
- 自由式路由收一条语句。有些版本由 Web Dynpro 数据预览承担它，该预览只执行选择列表由字段名组成的聚合语句，
  并且**以换行为语句结尾**。7.50 实测：`OBJ_NAME` + 换行 + `LIKE` 到达时变成 `OBJ_NAMELIKE`，两行的请求体会
  按第二行报语法错。abap-atlas 不再为该后端改写语句：裸 `SELECT` 改走实体路由，带子句的语句在实体路由上以完整
  `SELECT` 重试。那边的语句是一行、最多 255 个字符（`ABAP_MAX_CHAR_COUNT`），更长的根本跑不了：按
  `E_SQL_UNSUPPORTED` 答复。
- `rowNumber` 是上限：服务会多答一行，答复按上限截断。

### 14.2 客户端采用的规则

`assertReadOnlySelect` 在发出任何请求之前运行。`details.gate` 是 `abap-atlas:sql`，`details.rule` 指明是
哪条规则拒绝的：

| `rule` | 拒绝条件 |
| --- | --- |
| `empty` | 去掉字面量与注释后没有代码 |
| `single-statement` | 任何位置出现 `;`，末尾那个除外（末尾的会先被摘掉） |
| `sqlKeywords` | 出现系统未启用的 DML/DDL 动词（按整词匹配） |
| `preview-write` | 同一类动词出现在预览路由上，这条路由任何配置都启用不了 |
| `statement-shape` | 第一个词既不是 `SELECT` 也不是 `WITH`，也不是已启用的 DML/DDL 动词 |
| `order-desc` | `ORDER BY ... DESC`，预览解析器会拒绝，且其报错指向语句末尾 |
| `table-alias` | `FROM` 或 `JOIN` 给表起了别名，网关会答"只允许一条 SELECT 语句" |

匹配识别字面量并按整词判断，因此 `SELECT ';' FROM T000` 与名为 `created` 的列可以过，而 `delete_flag`
不会被当成动词。拒绝会点名规则、触发的词或片段，并说明没有向系统发出任何东西。

### 14.3 边界

只在改写可证时才改写；否则语句按原样发出，或被拒绝。最便宜、最不走样的修补先试，哪一个候选被版本接受就停止。

| 改写 | 生效条件 |
| --- | --- |
| `semicolon` | 末尾一个 `;`（其后只有空白或注释）。出现在别处的 `;` 仍按 `single-statement` 拒 |
| `into` | 调用方自带的 `INTO` 目标：服务把语句包进自己的 `INTO TABLE @DATA(...)`，不摘掉就拒。`INTO` 在 `FROM` 之前时，连同目标一起摘掉、保留 `FROM`；在之后时，其后整段都是目标 |
| `up-to` | `UP TO n ROWS`。7.50 把 `UP TO` 读成名字列表的一部分（`... GROUP BY MANDT UP TO 5 ROWS` 答"GROUP BY 列表的元素必须用逗号分隔"），因此整段摘掉，`n` 变成实际 `rowNumber`；只会收窄上限，不会放宽 |
| `paren` | 预览的词法器读不了当前的括号写法：全角括号、函数名与括号之间的空白、或括号紧贴名字。所有版本都做，且从不改变名字 |
| `select-list` / `select-list-entity` | 实体没有的投影列名被替换为字典最接近的列（80% 以上）、去掉，或当所有列都不存在时改用实体的全部列 |

不改写、按系统原话或 `E_SQL_UNSUPPORTED` 答复：聚合（`COUNT`、`SUM`、`MIN`、`MAX`、`AVG` 等）、`WITH`、
`ORDER BY ... DESC`、表别名、连接、子查询、`UNION`、`FOR ALL ENTRIES`、`HAVING`，以及任何放不进所嵌那一行
255 字符的语句。

`TOP n` 也不改写：ABAP Open SQL 没有 `TOP`，写了就在发请求前答 `E_ARGUMENTS`，拒绝里点名承载行数上限的 `rowNumber` 参数。

### 14.4 括号与空白

在 7.50 的自由式预览上实测：`WHERE (MANDT = '100')` 被拒（`')' is required`），`WHERE ( MANDT = '100')`
能跑；`COUNT(*)` 能跑，`COUNT (*)` 被拒（`"(*)" is not allowed`）；全角括号会被读进名字里。因此词法器把
`(NAME` 与 `NAME (` 各当成一个 token，修补就是逆转它的最小改动：全角括号写成 ASCII 一对、开括号紧贴名字时
在其后补一个空白、函数名与括号之间的空白去掉。关键字前面的空白保留，因为 `WHERE (` 既是调用方的写法也是
能跑的写法。运算符、名字与条件内部的空白一概不动；因此修补过的语句仍然表达调用方写下的意思。

### 14.5 同类的其它口径

- 只有当真正发出的语句与被发出的那条不同时才出现 `rewritten`，`note` 说明改了什么；数组按应用顺序列出
  每项修补（`semicolon`、`into`、`up-to`、`paren`、`select-list`、`select-list-entity`）。试过不止一个
  候选时，`attempts` 逐个列出候选与版本答复的状态（`original`、`select-list` 等），`rowNumber` 是实际
  用到的上限。拒绝时也把试过的候选写进那句话里。
- **`E_SQL_UNSUPPORTED`** 是"那个版本无论怎么写都跑不了"的拒绝：聚合、`WITH`、或比它所嵌那一行更宽的语句。
  它点出限制与出路（用 `adt_data_preview` 读表或收窄列名）。
- `adt_data_preview` 带 `filter` 时拼出 `SELECT <columns> FROM <entity> WHERE <filter>`，走同一套修补与
  同一道闸门，因此那边的拒绝也带相同的 `rule` 名；答复在 `statement` 里给出拼出的语句，freestyle 拒绝时
  兜底为 `route: ddic-statement`。只给 `columns` 不给 `filter` 时仍走实体路由，答复在这里按请求的列投影。
