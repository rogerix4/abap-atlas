[English](CAPABILITY.md) · **简体中文**

# 能力清单

本文档是 abap-atlas 的能力清单：逐项说明每项能力的作用对象、提供该能力的工具与 action，以及它在
ABAP 7.50 与 8.16 上是否可用。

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
| `ADT` | 调用 SAP 的 ADT 集合，路径与媒体类型由该系统的 discovery 文档给出 |
| `MCP` | 本服务器自己实现的一层：工具经 `tools/list` 与 `adt_help` 暴露，由 `tools/call` 与 `adt_invoke` 执行；每个应答都携带符合工具 `outputSchema` 的 `structuredContent` 对象；concise 答复在 `content[].text` 给自包含摘要，`structuredContent` 为完整 JSON 文档（预算为 `output.maxBytes` 的一半）；读工具接受 `responseFormat` 取 `concise` 或 `detailed`，`detailed`（写工具默认）同时把完整文档放进 `content[].text`；另注册资源模板与提示模板 |
| `Bridge` | 由 ABAP 代码执行 ADT 没有提供资源的事。只有 `Bridge` 的行表示这项能力在所有版本都没有 ADT 资源（dynpro、CUA、SmartForm、事务码），版本格按此写 `ADT ➖ / Bridge ✅`。创建或删除成功时不额外附带消息；`TR_TADIR_INTERFACE` 登记失败会报错并回滚，不留下无 `TADIR` 行对象 |
| `ADT+MCP` | 由两层协同完成：ADT 执行操作，服务器补充校验、投影或策略 |
| `ADT+Bridge` | 该能力在公布了资源的版本走 ADT，在没有资源的版本走 bridge，因此一行跨两层，版本格说明当次是哪一层作答 |

### 0.3 列

| 列 | 内容 |
| --- | --- |
| `ID` | 0.1 定义的稳定标识符 |
| `集合` | 该行实际到的 ADT 集合（`activation`、`cts/transportrequests`、`enhancements/enhsxs` 等）；`{objectType}` 表示随对象类型变化的部分；该版本确实没有 ADT 集合时为 `-` |
| `能力` | 该行实现的功能，写成「功能名（类型键）」，例如“表（`TABL/DT`）”；哪些动作可用见项目符号与版本格 |
| `层` | 实现该能力的层，定义见 0.2 |
| `7.50`、`8.16` | 该版本上的操作，每行一个，标记见 0.4 |
| 项目符号 | 表下的条目写明工具、它的 action、可用参数与产出；被拒时写错误码与触发条件；不写测量过程与实现 |

- `adt_codeintel` 的四个动作都要求 `type`+`name`+`line`+`column`，`adt_versions` 的 `content_get`/`diff_get` 要求 `version`，`adt_aff` 的 `files_list`/`read` 要求 `type`；`specification_get` 允许用 `path` 代替 `type`。
- 每个 action 的必输字段写在工具旁的 `actionArguments` 与 `adt_help tool=<名>` 里；依赖取值的必填写在工具描述里（`packageName`，容器型对象给 `group`，包不是 `$TMP` 时给 `transportRequest`，行区间或 `find`），缺字段由参数校验或处理函数拒绝并点名。
- schema 顶层不写 JSON Schema 组合关键字（`anyOf`、`oneOf`、`allOf`、`not`、`if`、`then`、`else`），规则写在它被读到也强被执行的地方。
- action 名统一写成「实体 + 动词」，同一个动作在所有工具里只用一个动词；工具本身已经点明实体时（`adt_package`、`adt_workspace`）直接写 `list`、`get`、`create`、`delete`。
- 全部工具的入参对象都是严格的：未声明的键在进入处理函数之前被拒绝并点名，嵌套记录（`objects[]`、`fields[]`、`functions[]`、`helpParameters[]`、`messages[]`）同理；同一件事的两种键名（`name` 与 `packageName`）由处理函数指出实际读的是哪一个。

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
- 只写有结论的层；`ADT ➖ / Bridge ✅` 表示 ADT 不支持、由 bridge 完成，ADT 覆盖后只把那一行改成
  `ADT ✅`，行与操作名不动。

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

- **A1**（`adt_system_list`）：参数 `system`；答 `systemIds` 或该系统的端点、模式与合并后的策略。凭据不回显。
- **A2**（`adt_system_capabilities`）：参数 `filter`（不区分大小写匹配路径、标题、媒体类型）、`withTemplates`（附 URI 模板与参数名）、`offset`、`maxResults`（每页 100）；答已公布的资源；越界或 `withTemplates` 非布尔时点名参数拒绝。
- **A3**（`adt_system_info`, `adt_session_reset`）：`adt_system_info` 不连系统，答 `opened`、`cookies`（仅名称）、`csrf`、`csrfSource`、`blocked`、`cooldownMs`、`reachable`、`lastFailure`；`adt_session_reset` 答 `dropped` 并取新令牌。
- **A4**（`adt_call`）：参数 `path`、`query`、`accept`、`maxBytes`、`raw`；调已公布的集合，正文按媒体类型给 `bodyJson`、对象引用或文本；未公布的路径在发出前以 `E_NOT_ADVERTISED` 拒绝并给出最接近的一条。
- **A5**（`adt_http_log`）：参数 `system`、`offset`、`maxResults`；答某系统最近 5000 条交换，最新在前，每条给 `seq`、方法、路径、状态、耗时、字节数；正文只留前 512 个字符。
- **A6**（`adt_catalog_search`）：参数 `query`（词全都要命中）、`group`、`kind`、`offset`、`maxResults`；每条给 `support`，折叠工具的行走 `callWith: "adt_invoke"`；没有条目命中每个词时改答命中任一词的条目，带 `relaxed: true` 与被丢弃的词。
- **A7**（`adt_manage` `action=object_types_list`, `action=discovery_raw_get`, `action=cache_clear`, `action=feature_probe`）：`object_types_list` 给对象类型；`discovery_raw_get` 带 `offset` 回 `nextOffset`；`cache_clear` 清缓存。
- **A8**（`adt_system_facts` `action=information_get`, `action=components_list`, `action=clients_list`, `action=users_list`, `action=servers_list`）：五个动作分别给系统、组件、客户端、用户与服务器；`filter` 过滤，`offset`、`maxResults` 分页，`total` 给总数。
- **A9**（`adt_system_facts` `action=package_settings_get`, `action=reentrancy_ticket_get`, `action=abap_release_get`）：前两者给检查设置（`showPackageCheckErrors`、`ignoreReleasedObjects`）与票据长度、脱敏值；`abap_release_get` 给 ABAP 版本与支持包。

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

- **A10**：`auth.type=basic` 的凭据经 `adt_auth_login` 或 `abap-atlas secret set` 存进加密文件存储，配置里写明文在加载时被拒；没有可用记录时打开登录表单并等待，第二个调用复用同一表单，窗口无人操作而关闭时答「表单关闭但没有登录」；Cookie 名与令牌值都不回显。
- **A11**：`auth.type=oauth2` 走客户端凭据授权并在过期前刷新令牌，`auth.type=bearer` 把令牌作为 bearer 头发送；stdio 与 HTTP 都适用。
- **A12**：默认关闭；启用需要 `server.forwardBearer=true`、HTTP 传输、入站 JWT（`server.auth.mode=jwt`、`jwksUrl`，可选 `issuer`、`audience`、`requiredScopes`）与一个 SAP OAuth 客户端；开启后每个调用方各有会话，Cookie、CSRF 与锁不共用。
- **A13**：会话按系统维护，Cookie 与 CSRF 令牌在调用之间保留；`adt_session_reset` 在 `dropped` 里回显被丢弃的 Cookie 名与令牌缓存；令牌被拒时刷新一次再重试。
- **A14**：`http.rateLimit`（或该系统的 `limits`）限并发，超限排队；传输失败按 `http.retries` 重试，`429` 按 `Retry-After` 暂停该系统；写进别人的请求需 `confirmForeignRequest: true`，否则以 `E_TRANSPORT_CONSENT` 拒绝。
- **A15**：`auth.mode` 为 `apiKey`/`jwt` 时校验入站凭据（缺失 401、不符 403），`cors.allowedOrigins` 校验 `Origin`（不符 403）；`auth.mode=none` 时 `Host` 只认 loopback。
- **A16**：stdio 承载工具调用；`--http` 时 `/health` 供探活、`/mcp` 完成 initialize；`transport=http` 且 `auth.mode=none` 时只允许绑定 loopback。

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

- **A17**：五个开关：`read`（读对象与源码）、`write`（含传输与 ATC 修复）、`activate`（只激活不写）、`data_preview`（看业务数据）、`sql`（自由式 SQL，动词由 `sqlKeywords` 限定）；没配 `policy` 的系统默认开读与 SQL，写、激活、数据预览关；缺哪个开关就报哪个，拒绝发生在连上 SAP 之前。
- **A18**：系统模式再限一层：`dev` 全开；`qas` 开读、数据预览、激活与 SQL，写始终关闭；`prd` 只允许读与数据预览；`adt_system_list` 回显配置里的开关，模式限制在调用时生效。
- **A19**：`writePackages` 限对象的包，`writeObjects` 限对象名；越界报 `E_PACKAGE_FORBIDDEN` 或 `E_OBJECT_FORBIDDEN`，`details.gate` 指明哪一道，读与激活不受限；`policy.blockedDataSources`、`server.denyActions` 以 `E_POLICY` 在发请求前拒绝。锁对象（`ENQU`）是 `writeObjects` 的例外：SAP 要求锁对象名以 `E` 开头，本服务器只接受客户锁对象命名空间 `EY*`/`EZ*`，其它 `E*` 名（如 SAP 的 `EC*`）在发送前以 `E_OBJECT_FORBIDDEN` 拒绝并在消息里写明该规则。
- **A20**（`adt_data_sql`）：参数 `sql`、`rowNumber`、`policy.sqlKeywords`；只放行一条读取语句，拒绝 `;`、非 `SELECT`/`WITH` 开头、未启用的写动词与表别名，`details.rule` 指出是哪条规则；拒绝会点名系统单行 255 字符的上限与实体的列名；权限类拒绝提示申请 `S_TABU_NAM`/`S_TABU_DIS`。
- **A21**（`adt_transport` `action=check`, `adt_transport_write` `action=arm`, `action=create`）：`arm` 用 `ttlSeconds` 绑定对象与请求；`check` 给 `needsRequest`；`create` 可带 `type`/`name` 查重；缺请求答 `E_TRANSPORT_REQUIRED`。
- **A22**（`adt_edit_review` `action=list`, `action=keep`, `action=undo`, `action=diff_get`）：`list` 列出经 `adt_object_write` 写入时记下的源码与状态，`id` 带系统、类型、名字与时间戳；`diff_get` 与当前工作区逐行比对，`undo` 写回（默认 `activate: true`），`keep` 只标记。
- **A23**（`adt_workspace` `action=status_get`, `action=diff_get`, `action=list`, `adt_workspace_write` `action=pin`, `adt_workspace_delete` `action=drop`）：`pin` 存快照；`status_get` 给 `changed`；`diff_get` 给逐行片段。
- **A24**（`adt_object_delete`）：每个改动类调用向本地 JSONL 台账追加一条（会话、requestId、系统、操作者、工具、结果、code、对象、脱敏参数），源码只记 `{omitted, bytes}`；删除前另存备份；`backup.status` 给 `complete`、`dictionary`、`absent`、`skipped` 或 `error`。
- **A25**：`server.output.format`、`responseFormat`（读默认 `concise`，写默认 `detailed`）、`server.output.maxBytes`；每个应答都携带符合 `outputSchema` 的 `structuredContent` 对象；concise 在 `content[].text` 给摘要，`structuredContent` 为完整文档（预算为 `output.maxBytes` 的一半），`isError` 也在 `structuredContent` 中给出错误信封；超限时带 `truncated` 与 `nextAction`。
- **A26**（读写拆分）：混合读写的工具把只读 action 留在原名下，写与删的 action 放进 `<tool>_write` / `<tool>_delete`（例如 `adt_package`、`adt_package_write`、`adt_package_delete`）；向基工具发送写 action 以 `E_ARGUMENTS` 拒绝并列出只读 action。
- **A27**（协议与可观测性）：目标为 MCP **2025-06-18**，三个 `listChanged` 均为 false；`adt_http_log` 的正文预览在裁剪前脱敏，每条记录带 `requestId`；明文登录 token 不出现在 `content[].text`。

### 1.4 没有删除服务时的删除

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| A28 | `deletion/delete` | 无删除服务时的字典对象移除 | ADT | 删除 ADT ✅ | 删除 ADT ✅ |

- **A28**（`adt_object_delete`）：先备份再删；答 `deleted`、`gone`、`residual`；对象是否还在以文档与源码共同判断，类与接口只用源码确认；依赖拒绝时给 `E_DEPENDENCY` 与 `dependents`，`cascade: true` 按该顺序代删（每个对象最多 10 个依赖、最多 3 层），每个依赖走同一套包、请求与校验规则。

### 1.5 包（DEVC/K）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| A29 | `packages` | 包（`DEVC/K`）元数据 | ADT+Bridge | 读取 ADT ➖ / Bridge ✅ | 读取 ADT ✅ |
| A30 | `packages` | 包（`DEVC/K`）约定与创建约束 | ADT+Bridge | 读取 ADT ➖ / Bridge ✅<br>校验 ADT ➖<br>翻译相关性 ADT ➖ | 读取 ADT ✅<br>校验 ADT ✅<br>翻译相关性 ADT ✅ |
| A31 | `packages/validation` | 包（`DEVC/K`）创建检查，不写入 | ADT+Bridge | 检查 ADT ➖ / Bridge ✅ | 检查 ADT ✅ |
| A32 | `packages` | 在传输请求中创建包（`DEVC/K`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>删除 ADT ✅ |
| A33 | `packages` | 包（`DEVC/K`）子项与包树 | ADT+Bridge | 读取 ADT ✅ | 读取 ADT ✅ |
| A34 | `packages` | 包设置（`DEVC/K`） | ADT | 读取 ADT ✅<br>修改 ADT ✅ | 读取 ADT ✅<br>修改 ADT ✅ |
| A35 | `packages` | 包接口与使用访问检查（`DEVC/K`） | ADT | 读取 ADT ➖<br>检查 ADT ➖<br>创建 ADT ➖ | 读取 ADT ➖<br>检查 ADT ✅<br>创建 ADT ➖ |

- **A29**（`adt_package` `action=get`）：给类型、软件组件、传输层与上层包；8.16 另带 `owner`、`packageType`、`isEncapsulated`、`recordChanges`，7.50 另带 `responsible`；`$TMP` 答 `LOCAL`、`recordChanges: false`；7.50 由 bridge 提供。
- **A30**（`adt_package` `action=conventions_get`, `action=constraints_get`）：`conventions_get` 给 `Z*` 包的软件组件与传输层，`constraints_get` 给创建时的名称与组件约束；7.50 无该集合：`conventions_get` 由 bridge 提供，`constraints_get` 在发送前答 `E_NOT_ADVERTISED`（7.50 不提供 `$constraints`）并提示改用 `action=check`。
- **A31**（`adt_package` `action=check`）：创建前的检查，不写入任何东西；答 `usable` 与拒绝原因（已存在、层无效、组件缺失等）；8.16 另把推导出的每一项写进 `defaults`；7.50 由 bridge 经 in-system API 提供，bridge 关闭时答 `E_CAPABILITY_DISABLED`。
- **A32**（`adt_package_write` `action=create`, `adt_package_delete` `action=delete`）：`create` 在 `transportLayer` 指定的层建包；`delete` 删并确认消失，目录里还有别的行时以 `E_POLICY` 拒绝，`nextAction` 指向 `adt_tadir_sweep`；未释放请求中删除的对象会留下 `TADIR` 行（`DEVCLASS` 仍指向该包），直到拥有它的请求释放结算才移除；通常/8.16 为 `DELFLAG='X'`，7.50 某些删除路径（实测 ADT 对象删除与包删除）可保持空白。无论是否 flag，该行都算目录非空，包删除仍以 `E_POLICY` 拒绝；`TADIR.PURGE` 与 sweep 按可传输包规则不强制清除（`TR 024`）；`action=delete` 默认关闭。7.50 在调用 bridge 前先做 `description`、`softwareComponent`、请求与 `recordChanges` 校验：缺 `description` 或 `softwareComponent` 答 `E_ARGUMENTS`，记录变更的包缺 `transportRequest` 答 `E_TRANSPORT_REQUIRED`，`recordChanges` 按 release 依据视为 true，缺参不向 bridge 发请求。
- **A33**（`adt_package` `action=tree_get`）：`tree_get` 把 `$TMP` 的树按对象类型分组，每个节点带名称、类型与数量；`user` 限定本地包的作用域；`descriptions` 取描述。

- **A34**（`adt_package` `action=settings_get`, `adt_package_write` `action=settings_set`; `adt_system_facts` `action=package_settings_get`）：`settings_get` 读包设置，`settings_set` 提交设置（可用 `settingsXml`）。
- **A35**（`adt_package` `action=use_access_check`, `action=interface_get`, `adt_package_write` `action=interface_create`）：`use_access_check` 在 8.16 展开 `devck` 的 `checkuseaccess` 模板（`/sap/bc/adt/packages/{packagename}/useaccesses/{packageinterfacename}`），带 `packagename`、`packageinterfacename` 与 `errsever` 发送 GET 并返回 SAP 域内结论：不存在的接口答 `ok: false`、`severity: "ERROR"`、`errorSeverity: "E"` 与系统原句（包接口 ... 不存在，8.16 实测）；这是域内业务答案，不是发送前拒绝，也不写入任何包接口。7.50 没有 `devck` 集合与 `checkuseaccess` 模板，`use_access_check` 在发送前答 `E_NOT_ADVERTISED`。两版均未公布包接口（`pmfki`）集合（7.50 与 8.16 实测），因此 `interface_get` 与 `interface_create` 仍在发送前答 `E_NOT_ADVERTISED`（读取与创建保持 `➖`）。官方客户端通过 AFF 文件（`<对象名>.<扩展名>`）与 creation adapter 访问包接口，而不是已公布的 discovery 集合，本服务器不伪造未公布的集合。**7.50 basis**：7.50 discovery 既不声明 `devck` 也不声明 `pmfki` 集合。**8.16 basis**：无 `pmfki` 集合；`devck` 的 `checkuseaccess` 模板已公布并由 `use_access_check` 使用。

### 1.6 业务对象

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| A36 | `bopf/businessobjects` | BOPF 业务对象 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| A37 | `bopf` | BOPF 辅助服务 | ADT | 校验 ADT ✅<br>读取 ADT ✅ | 校验 ADT ✅<br>读取 ADT ✅ |

- **A36**（`adt_bopf` `action=model_get`, `action=document_get`）：`model_get` 读业务对象的模型（节点、持久化、元素、关联、动作、校验与查询），`document_get` 给原始文档。

- **A37**（`adt_bopf` `action=validation_check`, `action=structure_fields_get`, `action=constants_get`, `action=contentassist_check`, `action=class_search`）：校验、结构字段、常量、内容补全与类搜索各一个动作，答各自的结果文档。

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

- **B1**（`adt_ddic` `action=text_elements_get`, `adt_ddic_write` `action=text_elements_set`; `adt_object_delete`）：写读 `symbols`/`selections`/`headings`，`type` 选 `PROG`/`CLAS`/`FUGR`，`language` 选语言；7.50 由 bridge 提供。
- **B2**（`adt_object_create`）：`written.verified` 为真表示 `sha256Sent` 与 `sha256Read` 相等；`verified` 只证明存储文本与发送内容一致，激活结果看 `activation`；`transportRequest` 在 7.50 必须是请求号；名字已存在答 `created: false`；源码类对象必须带 `writeSource`；未声明的参数与 `spec` 键被拒并点名。
- **B3**（`adt_object_write`）：`activate` 激活，`check` 先跑语法检查（不过则保留文本且不激活）；`objects` 一次写多条，被拒的条目记在 `failed`；`plan: true` 只答会写什么且不发请求；批量写用 `confirm: "WRITE"`；答 `sha256Sent`、`sha256Read` 与 `transportFromLock`。
- **B4**（`adt_object_patch`）：按 `fromLine`/`toLine`、字符范围或 `find`（`regex`、`occurrence`）替换，给 `replacements`、`changedLines` 与写后读回的哈希；改回活跃版的那次写入不落地，答 `changed: false`、`patchedOn: "inactive"`。
- **B5**（`adt_object_check`）：参数 `reporter`，`listReporters: true` 列可用报告器及其支持的类型；错误带行列与消息；报告器未公布或不覆盖该类型时在发请求前以 `E_INVALID_ARGUMENT` 拒绝并列出支持的类型；`errors: 0` 只表示真的检查过。
- **B6**（`adt_object_activate`）：`preaudit` 先跑预审，`forced` 允许带错误激活，`objects` 按依赖顺序传；另认 `DYNP`、`CUAD`、`SSFO`、`SSST`；有语法错误时整批不激活并列进 `remainingInactive`；成功回 `active: true`；激活没执行时给 `activeSha`、`inactiveSha`。
- **B7**（`adt_inactive_list`）：参数 `filter`（名称子串）；列全部已保存未激活的对象（名称、类型、uri、用户与请求），本次运行创建、写入、删除或激活过的条目带 `changedByUs`（`operations`、`at`）；`ours` 只看带标记的条目给结论。
- **B8**（`adt_object_delete`）：先备份再删，以对象文档与源码确认消失；`action=check` 只问可删性与引用；`cascade` 先删依赖；`purgeOrphan` 清目录行，答 `purged`、`remaining`；可传输包的行保留到请求释放结算，通常/8.16 为 `DELFLAG='X'`，7.50 某些删除路径（实测 ADT 对象删除、包删除）可保持空白；无论是否 flag，包删除仍计非空并拒绝；打开 `allowTadirDelete` 后 sweep/清除也不强制删（`TR 024`），只有释放请求才移除；bridge 自身对象删除仍显式置 `DELFLAG='X'`；答 `deleted`、`gone`、`alreadyGone`；`action=check` 在 7.50 未公布。
- **B9**（`adt_lock` `action=list`, `action=gc_run`, `action=probe`）：`list` 列持有的锁，`gc_run` 释放（`uri` 只放一个），`probe` 查某对象是否被锁；锁所属请求已不存在时答 `locked: true`、`kind: "lock-orphan"` 与那个请求号。

- **B10**（`adt_object_delete` `objects`）：批量 `check` 一次请求返回逐对象 verdict；批量 `delete` 逐项返回 `deleted`、`gone`、`messages`、`lockReleased`；`cascade` 对单对象与列表都在发送前拒绝，并指向 `adt_where_used` 加显式 `objects`。

## 3. 仓库、检索与上下文

### 3.1 搜索

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| C1 | `repository/informationsystem/search` | 仓库快速搜索 | ADT | 读取 ADT ✅<br>结构化 ADT ✅ | 读取 ADT ✅<br>结构化 ADT ✅ |
| C2 | `features/repository/textsearch` | 本地源码文本搜索 | MCP | 读取 ADT ✅ | 读取 ADT ✅ |

- **C1**（`adt_search`）：参数 `query`（`*`、`?`）、`type`、`packageName`、`user`、`maxResults`、`searchMode`；给名称、类型键、对象 URI 与包，单次约 200 条封顶；`searchMode=structured` 在本地按 `type`/`packages` 过滤，答复带 `searchMode: structured`。
- **C2**（`adt_text_search`）：参数 `query`（正则）、`type`、`packageName`、`group`、`maxMatches`、`maxObjects`；给行号与上下文行；达上限时答 `stoppedAtLimit`、`truncated`；`group` 限定一个函数组，与 `packageName` 同给被拒。

### 3.2 仓库注册表与寻址

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| C3 | `sap/discovery` | 系统对象类型注册表 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| C4 | `repository/informationsystem` | 仓库分面与虚拟文件夹 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| C5 | `repository/informationsystem` | 读取仓库词表 | ADT | 发布状态 ADT ✅<br>可执行对象类型 ADT ✅<br>语言版本 ADT ➖<br>传输属性 ADT ➖<br>生成器 ADT ➖ | 发布状态 ADT ✅<br>可执行对象类型 ADT ✅<br>语言版本 ADT ✅<br>传输属性 ADT ✅<br>生成器 ADT ✅ |
| C6 | `sap/uri` | 对象 URI 与链接 | ADT+MCP | 读取 ADT ✅ | 读取 ADT ✅ |
| C7 | `repository/informationsystem/fullnamemapping` | 由对象 URI 反查仓库标识（包、对象类型、对象名） | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| C8 | `repository/nodepath` | 返回单个对象在仓库树中的位置 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **C3**（`adt_navigate` `action=object_types_list`）：参数 `filter`、`capability`、`authorization`；给类型键、标签、类别、URI 模板与名称长度上限，另给 `capabilities` 与 `authorizations` 直方图，缺字段以 `absentFields` 点名。
- **C4**（`adt_repository` `action=facets_get`, `action=property_values_get`, `action=virtual_folders_list`）：`facets_get` 列可分组维度，`property_values_get` 给取值，`virtual_folders_list` 归组并给对象数；用错 `preCondition` 时被 422 拒绝。
- **C5**（`adt_repository` `action=release_states_list`, `action=abap_language_versions_list`, `action=executable_object_types_list`, `action=transport_properties_get`, `action=generators_list`）：五个动作各读一张词表；7.50 只答 `release_states_list` 与 `executable_object_types_list`，`abap_language_versions_list` 与 `transport_properties_get` 按名拒绝，`generators_list` 在发送前答 `E_NOT_ADVERTISED`。
- **C6**（`adt_object_uri`）：给 URI 与 `adt://<系统>/<路径>` 链接，并读对象文档答 `exists` 与简短描述；主集合未公布时改用已公布的替代集合；版本一个集合都不服务时答 `exists: null`、`reason: collection-not-served`，并提示用 `adt_search` 取对象自己的 URI。
- **C7**（`adt_repository` `action=full_name_get`）：由对象 URI 反查包、对象类型、对象名与工作台类型键，也可传 `type`+`name`+`group`；`fullName` 与 `scope` 为空时不出现并附说明，映射不到时 `mapped: false`。
- **C8**（`adt_repository` `action=nodepath_get`）：给对象在仓库树中的层级，每层带 URI、类型、名称、上级 URI 与类别。

### 3.3 关系

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| C9 | `objectrelations/components` | 对象关系图 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |
| C10 | `objectrelations/network` | 对象周围的关系网络 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |

- **C9**（`adt_context` `action=relations_components_list`）：答 `componentsResponse`，按关系类别列出组成项（对 `DDLS` 为空清单）；7.50 无该集合（404）。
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

- **C12**（`adt_context` `action=documentation_get`）：答 `via` 与文本：`via: abap-doc-comments` 是从源码的 `"!` 注释拼出的 ABAP Doc，`via: ktd` 是对象的长文本，`via: none` 表示两者都没有。

### 3.7 权限对象

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| C13 | `aps/iam` | 授权对象、字段与 SU24/SU22 缺省 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **C13**（`adt_context` `action=authorization_get`）：参数 `kind` 选 `object`/`field`/`default`/`external`，分别给授权对象的字段与活动码、字段的域与检查表、SU24 缺省所需对象、SU22 的活动与检查指示；7.50 无此集合，发送前答 `E_NOT_ADVERTISED`。

### 3.8 仓库属性、收藏与使用范围

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| C14 | `repository/informationsystem/objectproperties` | 仓库对象属性（`uri`/`facet`） | ADT | 读取 ADT ➖ | 读取 ADT ✅ |
| C15 | `repository/virtualfolders` | 仓库收藏与使用范围 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |

- **C14**（`adt_repository` `action=object_properties_get`）：参数 `uri` 与重复 `facet`；给对象属性行（`SOURCETYPE`、`PACKAGE`、`OWNER`、`VERSION` 等）；7.50 未公布该服务，答 `E_NOT_ADVERTISED`。
- **C15**（`adt_repository` `action=favorites_get`, `action=usage_scope_get`）：`favorites_get` 读收藏文档，`usage_scope_get` 按 `uri`（或 `scopeXml`）返回使用范围。8.16 两者都可用（实测）；7.50 未公布 `objectFavorites`，且 `usageReferences` 没有 scope 模板，两个动作在发送前答 `E_NOT_ADVERTISED`。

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

- **D1**（`adt_object_meta`）：给名称、类型键、描述、语言、负责人、包、创建与修改的时间与人、版本状态与链接；对象不存在答 `E_NOT_FOUND` 并给出拼接的 URI。`document.type` 是系统返回的真实类型（8.16 实测：请求 `STRU` 查 `T000` 答 `type: "STRU"`、`document.type: "TABL/DS"`、`document.name: "T000"`）；解析类型与请求类型不同时另回填 `resolvedType`、`resolvedTypeLabel` 与 `typeNote`。
- **D2**（`adt_object_bundle`）：参数 `includeSource`、`includeOutline`、`name`、`group`；一次取回元数据、源码与大纲，另带 `lineCount`、`sha256` 与 `inactive`；未激活清单读不到时 `inactive` 为 `null`；函数组省略 `group` 时由仓库搜索解析，回 `group` 与 `groupResolved: true`。
- **D3**（`adt_object_read`）：参数 `version`（`active`/`inactive`/`workingArea`）、`member`、`include`、`offset`、`maxLines`、`group`；超出字节预算报错而不是静默截断；`group` 省略时由仓库搜索解析，定位不到以 `E_ARGUMENTS` 拒绝并点名 `group`。
- **D4**（`adt_outline`）：列源码里的符号与行号，`structure: true` 改用对象结构（带嵌套、可见性与描述）。
- **D5**（`adt_codeintel` `action=type_hierarchy_get`）：在 `type`+`name`+`line`+`column` 上取类型层级，`direction` 选 full/super/sub，`depth` 限层数；7.50 忽略后两者返回整棵树。
- **D6**（`adt_element_info`）：参数 `fullName`（表字段写 `表.字段`）或位置形式（`type`+`name`，或 `uri` 加 `line`/`column`）；给数据类型、长度、数据元素、四档标签、文档与链接，方法参数与字典字段的所属表在 `members` 里分组给出；位置什么都描述不了时答 `empty: true` 并附说明。
- **D7**（`adt_where_used`）：参数 `maxResults`、`snippets`、`maxSnippets`；每条给 URI、包与用法，服务端截断时带 `capped`；服务端不给片段时以 `snippetNote` 说明；零引用时随 `note` 与零计数返回。
- **D8**（`adt_versions` `action=list`, `action=content_get`, `action=diff_get`, `adt_diff`）：`list` 给 `part` 的版本清单，`content_get` 取正文（`maxLines` 默认 400），`diff_get` 给 `version` 与 `against`，`adt_diff` 给两侧 sha。
- **D9**（`adt_aff` `action=files_list`）：列 AFF 文件集（`affName`、主文件、可读性、语言分片），并给 `exists`/`existsVia`；`probe: true` 时逐文件给 `exists` 与状态。`affName` 接受声明的名字（`source/main`、`includes/<名>`）及短名（`main`、`definitions`、`implementations`、`macros`、`testclasses`、`localtypes`）；`action=read` 接受同样的短名（D10）。
- **D10**（`adt_aff` `action=read`）：读一个 AFF 文件，给 `lineRange`/`totalLines`/`truncated`、字节数与 sha；短名映射同 D9；未声明的名字在发送前以 `E_INVALID_ARGUMENT` 拒绝，`details.allowed` 列出全部合法 AFF 名。
- **D11**（`adt_aff` `action=specification_get`）：给服务器驱动对象的 JSON 模式与表单配置；普通对象答 `jsonSchema: null`，并逐文件给存在性与媒体类型。
- **D12**（`adt_any_object` `action=resolve`, `action=get`, `adt_any_object_write` `action=set`, `adt_any_object_delete` `action=delete`）：`resolve` 给寻址与模板；`get` 给文档；`set` 写对象文档并激活，必须给 `packageName`。
- **DDIC 同名解析（D1-D4、D8）**：同名对象按精确类型重查一次，答 `requestedType`、`resolvedType`、`resolvedTypeLabel`、改名时的 `requestedName`/`resolvedName` 与 `typeNote`；所有候选都读不到时只答请求类型自己的 `E_NOT_FOUND`。

### 4.2 重构与代码导航

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| D13 | `refactorings` | 符号重命名，覆盖所有受影响对象，逐范围验证 | ADT | 修改 ADT ✅ | 修改 ADT ✅ |
| D14 | `refactorings` | 包变更 | ADT | 修改 ADT ✅ | 修改 ADT ✅ |
| D15 | `abapsource/occurencemarkers` | 源码位置上符号的全部出现 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D16 | `abapsource/codecompletion/proposal` | 光标位置的补全建议 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D17 | `navigation/target` | 源码位置处的跳转定义 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| D18 | `abapsource/codecompletion/insertion` | 代码补全插入与语言服务可用性 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **D13**（`adt_refactor` `action=rename`）：参数 `type`+`name`+`line`+`column`、`newName`、`preview`、`transportRequest`；`preview` 只给计划，执行后逐范围读回验证；未给请求号时用已 arm 的请求或对象自己点名的请求。
- **D14**（`adt_refactor` `action=move`）：参数 `evaluate`/`preview`、`transportRequest`；预览给变更文档，执行需 `transportRequest`（`$TMP` 除外），以对象 `packageRef` 验证落点。
- **D15**（`adt_codeintel` `action=occurrences_get`）：给符号的全部出现（声明、读取、写入）与行列范围；列号按 0 基换算。
- **D16**（`adt_codeintel` `action=completion_get`）：给光标位置的补全候选及其种类与可见性。
- **D17**（`adt_codeintel` `action=definition_get`）：给引用处的目标对象与源码位置；服务解析不到目标时答 `E_NOT_FOUND`。

- **D18**（`adt_codeintel` `action=insertion_get`）：参数 `uri` 带位置片段（`/source/main#start=行,列`），`patternKey` 转大写后发送；答插入内容；服务未公布时答 `E_NOT_ADVERTISED`。8.16 实测：URI 不带片段或 `patternKey` 为小写时服务答 400 `ExceptionCodeInsertionFailed`。

### 4.3 包含文件与方法

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| D19 | `oo/classes` | ABAP 类（`CLAS/OC`）包含文件 | ADT | 读取 ADT ✅<br>修改 ADT ✅ | 读取 ADT ✅<br>修改 ADT ✅ |
| D20 | `oo/classes` | ABAP 类方法（`CLAS/OC`）声明 | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **D19**（`adt_object_read`, `adt_object_write`）：参数 `include` 选 `definitions`、`implementations`、`macros`、`testclasses`、`localtypes`；未声明的包含名按名字拒绝并列出该对象的全部包含。写入答的 `verified` 只证明存储文本匹配，激活结果看 `activation`。
- **D20**（`adt_class_method` `action=list`, `action=create`, `action=update`, `action=delete`）：`list` 给方法名、段、签名与行号；`create` 声明并追加实现桩；`update` 换签名；`delete` 同时移除声明与实现。

### 4.4 函数组与函数模块

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| D21 | `functions/groups` | 函数组与函数模块源码（`FUGR/F`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **D21**（`adt_function` `action=group_get`, `action=module_get`, `action=include_list`; `adt_object_create`, `adt_object_write`, `adt_object_delete`）：`group_get`/`module_get`/`include_list` 读函数组；创建始终给 `group`。

## 5. 字典

### 5.1 表（TABL/DT）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E1 | `ddic/tables` | 表（`TABL/DT`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |
| E2 | `ddic/db/settings` | 表（`TABL/DT`）技术设置 | ADT+Bridge | 读取 ADT ➖ / Bridge ✅ | 读取 ADT ✅ |

- **E1**（`adt_ddic` `action=table_fields_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`）：`table_fields_get` 给字段与键标记；建改删走 `adt_object_create`/`write`/`delete`；带 `fields` 的创建写字段并激活；7.50 经 bridge。
- **E2**（`adt_ddic` `action=table_settings_get`）：读数据类、大小类别、存储类型与日志标记（`dataClassCategory`、`dataClass`、`sizeCategory`、`storageType`、`loggingEnabled`）；只读，不提供写入；7.50 由 bridge 提供；字典里不存在的名字答「不存在」。

### 5.2 结构（TABL/DS）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E3 | `ddic/structures` | 结构（`TABL/DS`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **E3**（`adt_ddic` `action=structure_fields_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`）：`structure_fields_get` 给字段与键标记；用 `STRU` 创建，先读骨架再写，要求时在同一次调用里激活。

### 5.3 数据元素（DTEL/DE）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E4 | `ddic/dataelements` | 数据元素（`DTEL/DE`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **E4**（`adt_ddic` `action=dtel_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`）：`dtel_get` 给类型、长度与四档标签；创建传该版本自己的文档（`adt_object_read` 读到的形状），传 DDL 文本被 400 拒绝；文档须带 `masterLanguage` 与 `language`。写入答的 `verified` 只证明存储文本匹配，激活结果看 `activation`。

### 5.4 域（DOMA/DD）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E5 | `ddic/domains` | 域（`DOMA/DD`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **E5**（`adt_ddic` `action=domain_get`; `adt_object_create`, `adt_object_write`, `adt_object_delete`）：`domain_get` 给数据类型、长度与固定值；创建与修改按骨架写入并激活（8.16 `via: adt`，7.50 `via: bridge`）；固定值写在 `adt_object_read` 读到的位置上。

### 5.5 表类型（TTYP/DA）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E6 | `ddic/tabletypes` | 表类型（`TTYP/DA`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>删除 ADT ✅ |

- **E6**（`adt_ddic` `action=table_type_get`; `adt_object_create`, `adt_object_delete`）：`table_type_get` 给行类型、访问方式与键定义；带行类型的创建写两次并激活；`keyKind: "unique"` 配标准表时系统答 `DO 832`；7.50 的读经 bridge 输出与 ADT 相同词表：`typeKind`、`accessType`、`keyDefinition`、`keyKind`、去前导零的长度与小数、`keyComponents` 与 `initialRowCount`。

### 5.6 锁对象（ENQU/DL）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E7 | `ddic/lockobjects/sources` | 锁对象（`ENQU/DL`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |

- **E7**（`adt_ddic` `action=lock_object_get`, `action=lock_object_modes_list`, `adt_ddic_write` `action=lock_object_create`, `adt_ddic_delete` `action=lock_object_delete`）：锁对象名必须位于客户命名空间 `EY*`/`EZ*`（SAP 要求 `E` 开头，其它 `E*` 如 `EC*` 属 SAP 命名空间，发送前以 `E_OBJECT_FORBIDDEN` 拒绝并写明规则）；`lock_object_create` 对已存在名称以 `E_UNSUPPORTED` 拒绝（经 `DD25L` 探测）；创建经 `TR_TADIR_INTERFACE` 登记 `TADIR`，登记失败必须报错并回滚，不留下无 `TADIR` 对象；无 `TADIR` orphan 通过 `lock_object_delete`（或 `adt_object_delete type=ENQU`）清理（受控、需 `confirm` 重复名称、先备份、回读验证对象与生成锁模块均消失）；8.16 `lock_object_get` 在 ADT 读超时或 5xx 时回退 bridge 字典读取（`LOCKOBJECT.READ`），404 仍答 `E_NOT_FOUND`；`lock_object_modes_list` 给 11 种模式。

### 5.7 搜索帮助

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E8 | - | 搜索帮助 | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |

- **E8**（`adt_ddic` `action=search_help_get`, `adt_ddic_write` `action=search_help_save`, `adt_ddic_delete` `action=search_help_delete`）：`search_help_save` 参数 `selectionMethod`、`helpParameters`；读回仍是未激活版（`state: "N"`）。

### 5.8 消息类（MSAG/N）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| E9 | `messageclass` | 消息类（`MSAG/N`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |
| E10 | `ddic` | DDIC parser info 与 SQLScript 校验 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |

- **E9**（`adt_ddic` `action=message_class_get`, `action=message_class_longtext_get`, `adt_ddic_write` `action=message_class_save`, `adt_ddic_delete` `action=message_class_delete`; `adt_object_create`）：读、写、删消息类与长文本；`messages` 按号 upsert；`message_class_save` 创建需要 `description` 与 `packageName`，缺参在发送前答 `E_ARGUMENTS`。

- **E10**（`adt_ddic` `action=drul_parser_info_get`, `action=sqlscript_validation_run`）：`drul_parser_info_get` 给 parser info 文档；`sqlscript_validation_run` 提交校验并给诊断。7.50 未公布 `drul/parser/info`，`drul_parser_info_get` 在发送前答 `E_NOT_ADVERTISED`；8.16 已公布（实测）。

## 6. CDS、RAP 与服务

### 6.1 数据定义（DDLS/DF）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F1 | `ddic/ddl/sources` | 数据定义（`DDLS/DF`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |
| F2 | `ddic/ddl/dependencies` | CDS 依赖图（`DDLS/DF`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |
| F3 | `ddic/ddl/elementinfo` | CDS 字段信息（`DDLS/DF`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |
| F4 | `ddic/ddl/validation` | 数据定义校验（`DDLS/DF`） | ADT | 校验 ADT ✅<br>检查 ADT ✅ | 校验 ADT ✅<br>检查 ADT ✅ |
| F5 | `aunit/dbtestdoubles/cds` | CDS 测试替身（`DDLS/DF`） | ADT | 依赖 ADT ➖<br>字段 ADT ➖<br>校验 ADT ➖<br>用例 ADT ➖ | 依赖 ADT ✅<br>字段 ADT ✅<br>校验 ADT ✅<br>用例 ADT ✅ |

- **F1**（`adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`; `adt_ddic` `action=ddl_create_statements_get`）：建读改写删走对象工具；`ddl_create_statements_get` 按 DDLS 数据定义语义生成建视图 SQL（8.16 认 `statementType`）；源无效或不是数据定义时答 `E_SAP`，保留系统原句并给中性说明（不再误称透明表）；写入的 `verified` 只证明存储文本匹配，激活结果看 `activation`。
- **F2**（`adt_cds` `action=dependencies_get`）：读依赖图，每条带 `depth`（1 为视图自己直接读的实体），另给 `direct` 计数；`withAssociations` 跟随关联，`dependencyLevel` 定深度；8.16 另给 `dbExists` 与 `acState`。
- **F3**（`adt_cds` `action=element_get`）：按限定名 `VIEW.FIELD` 读类型、长度与四档标签；`paths` 收限定名数组，`path` 是单字符串别名，显式 `path`/`paths` 优先于回退用 `name`（查根元素）；字段不暴露时答 `found: false`；嵌套分量（如字段所属的表）在 `members` 里单独给出。
- **F4**（`adt_cds` `action=ddl_validation_check`, `action=migration_check`）：`ddl_validation_check` 必须传 `packageName` 与 `description`，答 `usable` 与 `severity`；`migration_check` 在 7.50 无此服务。
- **F5**（`adt_cds` `action=test_dependencies_get`, `action=test_fields_get`, `action=test_validation_check`, `action=test_cases_list`）：四个动作给依赖、字段、校验与建议用例；关联在 `associations`，`count` 只算列；7.50 未公布，校验与用例在发请求前被拒。

### 6.2 访问控制定义（DCLS/DL）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F6 | `acm/dcl/sources` | 访问控制定义（`DCLS/DL`） | ADT | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **F6**（`adt_cds` `action=dcl_get`; `adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`）：`dcl_get` 读源码；权限关系要写 `grant select on <实体>` 与 `where` 条件，字段名裸写；7.50 上同一份源码激活被拒。

### 6.3 元数据扩展（DDLX/EX）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F7 | `ddic/ddlx/sources` | CDS 元数据扩展（`DDLX/EX`） | ADT | 创建 ADT ➖<br>读取 ADT ➖<br>修改 ADT ➖<br>删除 ADT ➖ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **F7**（`adt_cds` `action=ddlx_get`; `adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`）：`ddlx_get` 读源码；基础视图需 `@Metadata.allowExtensions: true`，扩展至少一条注解（`SDDIC_ADT_DDLX 014`/`065`）。

### 6.4 服务定义（SRVD/SRV）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F8 | `ddic/srvd/sources` | 服务定义（`SRVD/SRV`） | ADT | 创建 ADT ➖<br>读取 ADT ➖<br>修改 ADT ➖<br>删除 ADT ➖ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **F8**（`adt_cds` `action=srvd_get`; `adt_object_create`, `adt_object_read`, `adt_object_write`, `adt_object_delete`）：`srvd_get` 读源码；创建默认 `srvdSourceType="S"`，另一种传 `sourceType: "X"`；`expose` 要求 CDS 实体存在且已激活。

### 6.5 行为定义（BDEF/BDO）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F9 | `bo/behaviordefinitions` | 行为定义（`BDEF/BDO`） | ADT | 创建 ADT ➖<br>读取 ADT ➖<br>修改 ADT ➖<br>删除 ADT ➖<br>校验 ADT ➖ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅<br>校验 ADT ✅ |
| F10 | `bo/behaviordefinitions` | 行为池的 RAP 处理器骨架（`BDEF/BDO`） | ADT+MCP | 创建 ADT ➖<br>读取 ADT ➖<br>修改 ADT ➖<br>删除 ADT ➖ | 创建 ADT ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ✅ |

- **F9**（`adt_cds` `action=rap_bo_structure_get`, `action=bdef_validation_check`; `adt_object_create`, `adt_object_write`, `adt_object_delete`）：读实体与允许的操作，校验已保存的源码；BDEF 名必须等于根视图实体名，`managed` 块需 `persistent table`。
- **F10**（`adt_cds_write` `action=rap_handler_skeleton_create`; `adt_object_create`）：`adt_object_create classCategory=behaviorPool` 加 `behaviorDefinition=<BDEF>` 写骨架，`rap_handler_skeleton_create` 生成 `lhc_*`。

### 6.6 注解定义（DDLA/ADF）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F11 | `ddic/ddla/sources` | CDS 注解定义（`DDLA/ADF`） | ADT | 读取 ADT ➖ | 读取 ADT ✅ |

- **F11**（`adt_ddic` `action=annotation_definition_get`）：读定义源码、描述与运行期元素；只读，不提供写删；7.50 未公布，答 `E_NOT_ADVERTISED`。

### 6.7 服务绑定（SRVB/SVB）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| F12 | `businessservices/bindings` | 服务绑定（`SRVB/SVB`）类型 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |
| F13 | `businessservices` | 服务绑定（`SRVB/SVB`）发布 | ADT | 创建 ADT ➖<br>读取 ADT ➖<br>删除 ADT ➖ | 创建 ADT ✅<br>读取 ADT ✅<br>删除 ADT ✅ |
| F14 | `bo/behaviordefinitions` | 行为定义工具辅助 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |
| F15 | `businessservices/bindings` | 服务绑定发现与服务信息 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |
| F16 | `ddic/ddl/relatedObjects` | DCL 校验与相关对象读取 | ADT | 校验 ADT ✅<br>读取 ADT ➖ | 校验 ADT ✅<br>读取 ADT ✅ |
| F17 | `ddic/ddl/sources` | CDS 注解、元素映射与迁移读取 | ADT | 元素映射策略 ADT ✅<br>注解定义 ADT ➖<br>迁移 ADT ➖ | 元素映射策略 ADT ✅<br>注解定义 ADT ✅<br>迁移校验 ADT ✅<br>迁移日志 ADT ✅<br>迁移搜索 ADT ➖ |

- **F12**（`adt_cds` `action=srvb_types_list`）：给绑定类型清单；8.16 答六行（`INA`、OData V2、OData V4、`SQL`）；7.50 未公布，答 404，其对象类型注册表里也没有 `SRV*` 类型。
- **F13**（`adt_release_service` `action=publish`, `action=unpublish`, `action=cleanup`; `adt_object_create`, `adt_object_read`, `adt_object_delete`）：发布、撤销发布与清网关注册行，参数 `bindingType`、`serviceName`；答 `rowsAfter`；7.50 未公布。

- **F14**（`adt_cds` `action=bdef_parserinfo`, `action=bdef_formatter`, `action=bdef_codecompletion`, `action=bdef_elementinfo`, `action=bdef_implementationtypevalues`, `action=bdef_interfaces`）：六个 BDEF 辅助动作，接受 `source`/`uri` 或 `path`/`type`；`bdef_formatter` 直接把源提交给服务，不合法 BDEF 由服务答 400（`Formatting is not possible due to syntax error`，实测），工具透传服务原句。
- **F15**（`adt_cds` `action=srvb_services_list`, `action=srvb_service_info_get`）：给绑定的服务、OData V2/V4 info URI 与版本，以及 OData 服务元数据（`serviceUrl`、`entitySets`、`navigations`），未发布的 V4 明确拒绝。
- **F16**（`adt_cds` `action=dcl_validation_check`, `action=related_objects_get`）：`dcl_validation_check` 报告 `SEVERITY`/`SHORT_TEXT`/`LONG_TEXT`（两个 release 均实测）；`related_objects_get` 读 `ddic/ddl/relatedObjects` 集合，8.16 已公布（实测），7.50 未公布则在发送前答 `E_NOT_ADVERTISED`。
- **F17**（`adt_cds` `action=annotation_definitions_get`, `action=element_mappings_get`, `action=migration_search`, `action=migration_logs_get`）：注解定义、元素映射与迁移查询；未公布的集合答 `E_NOT_ADVERTISED`。7.50 公布两个无模板的 `ddic/ddl/elementmappings` 集合，`kind=strategies` 直接读 `/sap/bc/adt/ddic/ddl/elementmappings/strategies`（实测三条策略）；7.50 无注解定义与迁移集合。8.16 的 `annotation_definitions_get` 读取整个 `/sap/bc/adt/ddic/cds/annotation/definitions` 集合（discovery 只有集合、无模板），响应可能很大（实测约 210 KB），`xml` 按输出上限截断到 8,000 字符；迁移校验可用（F4 实测），迁移日志按模板 `/sap/bc/adt/ddic/ddl/migration/logs/{logId}` 展开且必须传 `logId`（缺参答 `E_ARGUMENTS`），`migration/search` 未公布（答 `E_NOT_ADVERTISED`）；`migration/bgruns` 是 POST-only 后台迁移运行（`migrationobjects.v2+xml`），不在只读面。

## 7. 增强

本章按 ADT discovery 公布的增强集合逐项记录。一个集合对应一条能力，集合在本版本是否可用写在该能力
自己的版本格与项目符号里。

### 7.1 增强点（ENHS）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| G1 | `enhancements/enhsxsb` | BAdI 定义（`ENHS`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |
| G2 | `enhancements/enhsxs` | 增强点（`ENHS`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ✅<br>删除 ADT ➖ / Bridge ✅ |
| G3 | `enhancements/enhsxs` | 增强点的内容守卫（`ENHS`） | ADT+Bridge | 删除 ADT ➖ / Bridge ✅ | 删除 ADT ➖ / Bridge ✅ |

- **G1**（`adt_enhancement` `action=badi_definition_list`, `adt_enhancement_write` `action=badi_definition_create`, `action=badi_definition_update`, `adt_enhancement_delete` `action=badi_definition_delete`）：列表、建、改、删 BAdI 定义，参数 `name`、`spot`、`interface`。
- **G2**（`adt_enhancement` `action=spot_list`, `action=spot_get`, `adt_enhancement_write` `action=spot_create`, `action=spot_update`, `adt_enhancement_delete` `action=spot_delete`）：列表、读、建、改、删增强点，参数 `name`、`packageName`；删除只对内容为空的点生效。
- **G3**（`adt_enhancement_delete` `action=spot_delete`, `action=implementation_delete`）：删点前先读该点持有的定义，定义不为空即拒绝且什么都不发，答复点名先用 `action=badi_definition_delete` 删掉它们；点空了之后删除才执行，答 `deleted` 与 `data`；删掉点里唯一一条定义时，点本身也被删掉。
### 7.2 增强实现（ENHO）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| G4 | `enhancements/enhoxh` | BAdI 实现（`ENHO`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |
| G5 | `enhancements/enhoxhh` | 隐式增强钩子（`ENHO`） | ADT+Bridge | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 创建 ADT ➖ / Bridge ✅<br>读取 ADT ✅ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |
| G6 | `enhancements/enhsxsb` | BAdI 校验与自定义逻辑注册 | ADT | 校验 ADT ➖<br>注册 ADT ➖<br>注销 ADT ➖ | 校验 ADT ✅<br>注册 ADT ✅<br>注销 ADT ✅ |
- **G4**（`adt_enhancement` `action=implementation_list`, `action=implementation_get`, `adt_enhancement_write` `action=implementation_create`, `action=implementation_update`, `adt_enhancement_delete` `action=implementation_delete`）：列表与读取实现，建改删走写入与删除工具。
- **G5**（`adt_enhancement` `action=hook_options_list`, `action=source_get`, `adt_enhancement_write` `action=source_save`）：`hook_options_list` 列可增强位置；基于类的实现没有正文，答 `E_NOT_FOUND` 并指向 `adt_object_read type=CLAS`。8.16 对已存在程序可用（实测 `RSPARAM` 1 条、`RSNAST00` 47 条、`ZTEST` 1 条）；新建程序可能因选项尚未生成答 400，400/403/5xx 以 `E_REMOTE`/`E_SAP` 带系统原句报告（不再都答 `E_NOT_ADVERTISED`）；`E_NOT_ADVERTISED` 只留给未公布该资源能力的 release（7.50）。

- **G6**（`adt_enhancement` `action=badi_validation_check`, `action=custom_logic_check`, `action=custom_logic_register`, `action=custom_logic_deregister`）：`badi_validation_check` 给校验消息；`custom_logic_*` 检查与增删注册。7.50 只公布 `enhancements/enhsxs` 与 `enhsxs/validation`，没有 `enhsxsb` 或 `enhsxsb/validation`，校验与注册/注销在发送前答 `E_NOT_ADVERTISED`；8.16 已公布（实测）；写入未做活体验证。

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
- **H1**（`adt_transport` `action=list`, `action=get`）：参数 `query`、`user`、`fromDate`、`toDate`、`requestStatus`（`D`/`P`/`O`/`R`）；`list` 过滤每一行自己的状态，挂在他人请求下的任务带 `parent`，父请求不在结果里时补 `parentStatus`；`get` 给某请求的任务与对象。
- **H2**（`adt_transport_write` `action=create`, `adt_transport` `action=attributes_get`, `action=targets_list`, `action=projects_list`）：`create` 用 `description`、`requestType`、`target` 建请求并读回任务；读不到任务报 `E_CHECK_FAILED`。
- **H3**（`adt_transport` `action=diff_get`, `action=check`）：`diff_get` 比较请求里的对象与当前工作区给 `changed`，`check` 判某对象是否需要请求（`needsRequest`、`result`、`packageOfObject`）。
- **H4**（`adt_transport_write` `action=release`, `adt_transport_delete` `action=delete`）：`release` 释放请求（`releaseTasks` 先放任务），`delete` 删请求；有未释放任务时先放任务，答 `tasksReleasedFirst`；导出可能单独失败，答 `ok: true` 与 `exportError`；两者默认关闭。

- **H5**（`adt_transport` `action=facets`）：给 facets 文档；`objectkeys` 动作已删除。
- **H6**（`adt_transport` `action=check` `objects`, `action=diff_get`; hard release fields）：`check` 支持 `checkObjects`，给逐对象 verdict 与 `okCount`、`recordingCount`；`diff_get` 给 `unifiedDiff`/`hunks` 与 `cursor`/`pageSize`。
- **H7**（`adt_transport` `action=solman_capabilities_get`, `action=solman_check_run`, `action=solman_config_get`, `adt_transport_write` `action=solman_approval_request`）：四个动作分别查能力、提交检查并给冲突与可审批对象、读配置、在有写策略与传输检查后提交审批。

## 9. 质量

### 9.1 ABAP 测试驾驶舱

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| I1 | `atc/worklists` | ABAP Test Cockpit | ADT | 运行 ADT ✅<br>读取 ADT ✅ | 运行 ADT ✅<br>读取 ADT ✅ |
| I2 | `atc/autoqf/worklist` | ATC 快速修正 | ADT | 读取 ADT ➖ | 读取 ADT ✅ |
| I3 | `quickfixes/evaluation` | 持久快速修正 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **I1**（`adt_atc` `action=run`, `action=result_get`, `action=finding_get`, `action=variants_list`）：`run` 跑变体（`objects`、`checkVariant`），`result_get` 给计数，`finding_get` 给详情，`variants_list` 列变体并给 `total`。
- **I2**（`adt_atc` `action=quickfixes_list`）：提案文档按 `checkMessages` 与 `selections`（`id`、`title`、`findingUri`）给出，原始文档在 `raw` 里；不提供自动修正的检查答空文档（`quickfixFlags` 全为 false），属正常应答；7.50 未公布 `atc/autoqf/worklist`，按缓存的 discovery 在发送前答 `E_NOT_ADVERTISED`。
- **I3**（`adt_atc` `action=quickfix_get`, `action=quickfix_apply`）：`quickfix_get` 必输 `markerIds` 与 `markerUri`（带 `#start=行,列`），每条给 `uri`、`type`、`name`、`description`；`quickfix_apply` 答 `deltas` 与 `messages`；都不写回对象。

### 9.2 ABAP Unit 与覆盖率

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| I4 | `abapunit/testruns` | ABAP Unit | ADT | 运行 ADT ✅ | 运行 ADT ✅ |
| I5 | `abapunit/testruns` | ABAP Unit 运行的语句覆盖率 | ADT | 覆盖率 ADT ✅ | 覆盖率 ADT ✅ |

- **I4**（`adt_quality` `action=unit_run`）：跑测试给 `methods`、`passed`、`failed`、断言值与源码行；`riskLevels` 选风险级别，`objects` 一次跑多个（条目自带类型，不需要顶层 `type`）；一条测试都没选中时答 `empty: true` 与 `note`；8.16 另给 `clientMaxRiskLevel`。
- **I5**（`adt_quality` `action=coverage_run`）：给每个包含的语句、分支与过程计数器，`statements.executed`/`total` 与 `statementCoverage` 是结论；执行被关闭时 `alerts` 带一条警告，所有计数器 `executed: 0`。

### 9.3 清理与格式化

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| I6 | `abapsource/cleanup/source` | ABAP 源码清理 | ADT | 清理 ADT ✅ | 清理 ADT ✅ |
| I7 | `abapsource/prettyprinter` | 源码上的 ABAP 美化器 | ADT | 格式化 ADT ✅ | 格式化 ADT ✅ |

- **I6**（`adt_quality` `action=cleanup_run`）：读工作区（有未激活草稿时读草稿），删除未被使用的静态声明变量（内联 `DATA(...)` 不在其列），`changed: true` 时行数在 `inputLines`/`outputLines`；`readFrom` 说明读的是哪一版，不存储内容（`note` 提示用 `adt_object_write` 写回）。
- **I7**（`adt_format`）：参数 `type`+`name`、`source`（`sourceFile` 被拒绝）、`maxBytes`（下限 1,000）；给格式化后的源码，`changed: true` 表示服务答了结果，`outputLines` 是行数；答到上限时 `nextAction` 给出所需字节数。

## 10. 运行时诊断

### 10.1 转储

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| J1 | `runtime/traces/abaptraces` | 短转储（ST22） | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **J1**（`adt_dump` `action=list`, `action=get`）：参数 `user`、`error`、`program`、`maxResults`、`from`、`to`；`list` 给转储，答 `page`（`first` 或 `complete`）、`nextTo` 与 `total`（该页条数），`to` 含边界；`get` 给种类、程序与出错位置。

### 10.2 跟踪

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| J2 | `runtime/traces/abaptraces` | ABAP 跟踪（ST12） | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **J2**（`adt_trace` `action=list`, `action=hitlist_get`）：`list` 列跟踪文件（`user`、`maxResults`），答该页与 `total`，每行带 `abapMs`、`databaseMs` 与 `hitList` uri；`hitlist_get` 按 `gross`/`net`/`procedural`/`count` 排序，给调用、方法与占比。

### 10.3 动态日志点（DLP）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| J3 | `dlp/logpoints` | 动态日志点（DLP） | ADT | 读取 ADT ➖<br>写入 ADT ➖<br>日志 ADT ➖ | 读取 ADT ✅<br>写入 ADT ✅<br>日志 ADT ✅ |

- **J3**（`adt_logpoint` `action=list`, `action=get`, `action=check`, `action=servers_list`, `action=logs_list`, `action=logs_get`; `adt_logpoint_write` `action=create`, `action=update`, `action=deactivate`, `action=logs_reset`; `adt_logpoint_delete` `action=delete`, `action=logs_delete`）：读、写、删日志点与日志；日志点没有日志键链接时答 `E_NOT_ADVERTISED`。`check` 与 `create` 接受带 `#start=行,列` 片段的对象 URI 或 `/source/main#start=行,列`；对象 URI（如 `/sap/bc/adt/programs/programs/<名>#start=1,1`）会规范化为 `/source/main#start=...` 并保留 `includes/...` 候选，推荐使用 `/source/main` 形式。直接把对象 URI 发给位置检查会让 release 报空程序名（`程序  不存在`，实测）；以首个成功解析的候选为准，不把该拒绝当作结论。

### 10.4 应用日志

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| J4 | `datapreview` | 应用日志（SLG1） | ADT+Bridge | 对象 ADT ✅<br>日志头 ADT ✅<br>消息 ADT ➖ / Bridge ✅ | 对象 ADT ✅<br>日志头 ADT ✅<br>消息 ADT ➖ / Bridge ✅ |

- **J4**（`adt_application_log` `action=logs_list`, `action=messages_list`, `action=objects_list`）：`objects_list` 给对象与子对象目录；`logs_list` 按时间倒序并应用 `maxResults`；`messages_list` 用 `logHandle` 读消息；都要 `data_preview`。

## 11. 数据

### 11.1 数据预览

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| K1 | `datapreview` | 数据预览 | ADT | 读取 ADT ✅<br>colmetadata ADT ✅<br>colcount ADT ✅<br>associations ADT ✅ | 读取 ADT ✅<br>colmetadata ADT ✅<br>colcount ADT ✅<br>associations ADT ✅ |
| K2 | `datapreview/freestyle` | 自由式数据预览 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |
| K3 | `datapreview` | 按 DDL 源名预览 CDS 视图数据 | ADT | 读取 ADT ✅ | 读取 ADT ✅ |

- **K1**（`adt_data_preview`）：参数 `entity`、`source`、`columns`、`filter`、`rowNumber`；答列与行，`rowNumber` 是上限；只给 `columns` 时按这些列投影，缺的列以实体列名拒绝；修补过时带 `rewritten`、`note`；`colmetadata`、`colcount`、`associations` 各读一份元数据。`colmetadata`/`colcount`/`associations` 在两个 release 上都可用（实测）；`colcount` 按 release 选语句（7.50 用 `SELECT COUNT(*) AS CNT`，8.16 用 `SELECT COUNT( * )`），`T000` 返回 5。
- **K2**（`adt_data_sql`）：参数 `sql`、`rowNumber`；执行单条只读 `SELECT`，写语句由 `policy.sqlKeywords` 在发出前拒绝；`TOP n` 以 `E_ARGUMENTS` 拒绝并点名 `rowNumber`；答 `rewritten` 与 `note`；跑不了时答 `E_SQL_UNSUPPORTED`；列名对不上时拒绝带 `details.suggestions`（每列给最接近的三个列名与 DDIC 描述）并在文案里点名最接近的那个，`details.retrySql` 给按最接近列改好的语句可直接重发；匹配度达 80% 的列名（包括 `WHERE` 里的）自动改正后重跑，答 `rewritten: ["column"]` 与 `note`。`paren` 修复同样作用于 `POST /datapreview/ddic` 回退路由（`route: ddic-statement`）：全角括号、函数名与括号间空白、紧贴名字的括号都会在路由前修复，回退答复带 `rewritten: ["paren"]`、`note` 与发送的 `statement`。
- **K3**（`adt_data_preview` `source=cds`）：参数 `ddlSourceName`；读 DDL 源并答列与行，路由字段为 `route: cds`。

## 12. Bridge（RFC 桥）

### 12.1 经典屏幕（dynpro）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| L1 | `features/bridge/dispatch` | 经典屏幕（dynpro） | Bridge | 读取 ADT ➖ / Bridge ✅<br>创建 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅<br>创建 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |

- **L1**（`adt_screen` `action=list`, `action=read`, `adt_screen_write` `action=create`, `action=update`, `adt_screen_delete` `action=delete`）：`create` 建屏幕并读回，`update` 整屏写回，`delete` 删；任何 action 都不收 `transportRequest`；`flowLogic` 必须是合法 dynpro 流程逻辑：实测 `PROCESS AFTER INPUT` 前缺少 `PROCESS BEFORE OUTPUT` 会被拒绝。

### 12.2 GUI 状态与标题（CUA）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| L2 | `features/bridge/dispatch` | GUI 状态（CUA） | Bridge | 读取 ADT ➖ / Bridge ✅<br>创建 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>复制 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅<br>创建 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>复制 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |
| L3 | `features/bridge/dispatch` | GUI 标题（CUA） | Bridge | 读取 ADT ➖ / Bridge ✅<br>创建 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅<br>创建 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |

- **L2**（`adt_gui_status` `action=list`, `action=read`, `action=function_read`, `adt_gui_status_write` `action=create`, `action=update`, `action=copy`, `adt_gui_status_delete` `action=delete`, `action=function_delete`）：列表与读取、增改删与复制状态，`copy` 用 `status`、`targetStatus`。
- **L3**（`adt_gui_title` `action=list`, `action=read`, `adt_gui_title_write` `action=create`, `action=update`, `adt_gui_title_delete` `action=delete`）：`list`/`read` 给标题码与文本，`create`/`update`/`delete` 增删改；不存在的标题答 subrc 4。

### 12.3 SmartForm

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| L4 | `features/bridge/dispatch` | SmartForm | Bridge | 读取 ADT ➖ / Bridge ✅<br>保存 ADT ➖ / Bridge ✅<br>激活 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅<br>保存 ADT ➖ / Bridge ✅<br>激活 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |
| L5 | `features/bridge/dispatch` | 智能样式（Smart Style） | Bridge | 读取 ADT ➖ / Bridge ✅<br>保存 ADT ➖ / Bridge ✅<br>激活 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅<br>保存 ADT ➖ / Bridge ✅<br>激活 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |

- **L4**（`adt_smartform` `action=function_module_get`, `action=xml_get`, `adt_smartform_write` `action=activate`, `action=save`, `adt_smartform_delete` `action=delete`; `adt_object_activate` `type=SSFO`）：`xml_get` 取表单文档，`save` 建 `$TMP` 表单（新建 form 首次 `save` 用 `overwrite: false` 或省略；`overwrite: true` 只更新已存在 form，不存在时拒绝），`activate` 生成打印函数模块；`adt_object_activate type=SSFO` 与 `activate` 是同一件事。
- **L5**（`adt_smartform` `action=style_get`, `adt_smartform_write` `action=style_save`, `action=style_activate`, `adt_smartform_delete` `action=style_delete`）：`style_get` 给样式文档；`style_save` 写入（`activate`、`overwrite`）。

### 12.4 事务码（SE93）

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| L6 | `features/bridge/dispatch` | 事务码 | Bridge | 读取 ADT ➖ / Bridge ✅<br>创建 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅<br>创建 ADT ➖ / Bridge ✅<br>修改 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |

- **L6**（`adt_transaction` `action=list`, `action=read`, `adt_transaction_write` `action=create`, `action=update`, `adt_transaction_delete` `action=delete`）：`list`/`read` 给码、类型与文本；`create`/`update` 未给的沿用现状。
### 12.5 SMW0 MIME 对象

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| L7 | `features/bridge/dispatch` | SMW0 MIME 对象（`W3MI`） | Bridge | 读取 ADT ➖ / Bridge ✅<br>更新 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ | 读取 ADT ➖ / Bridge ✅<br>更新 ADT ➖ / Bridge ✅<br>删除 ADT ➖ / Bridge ✅ |

- **L7**（`adt_smw0` `action=info`, `action=download`; `adt_smw0_write` `action=upload`; `adt_smw0_delete` `action=delete`）：`RELID` 固定为 `MI`；`info` 给 `objid`、`filesize`、`mimetype`；`delete` 用 `confirm` 重复 `objid`。
## 13. ABAP Cloud

### 13.1 ABAP Cloud 契约

| ID | 集合 | 能力 | 层 | 7.50 | 8.16 |
| -- | --- | --- | --- | ---: | ---: |
| M1 | `apireleases` | ABAP Cloud 就绪性与 API 发布契约 | ADT+Bridge | 读取 ADT ➖ / Bridge ✅ | 读取 ADT ✅ |

- **M1**（`adt_cloud` `action=readiness_get`, `action=state_get`）：`readiness_get` 给能否用于 Cloud 与阻碍项；`state_get` 给契约的 CRUD 与 `supportedcontracts`；7.50 的 `state` 退到分类，答 `contractCount: 0`、`object.via: "classification"`。

## 14. 专题：预览语句的口径与改写

`adt_data_sql` 与 `adt_data_preview` 带 `filter` 的路径都先尝试 `/sap/bc/adt/datapreview/freestyle`。
什么能到达该端点由请求之前的同一次判定决定；freestyle 的拒绝会在 `POST /datapreview/ddic` 上以一条
完整 `SELECT` 重试；release 对两者各自怎么处理，是本章其余部分的内容。

### 14.1 后端差异

- 实体路由（`POST /datapreview/ddic`）接收实体名并执行普通 SQL；客户端总是在正文里发送完整语句。官方
  `DPQueryExecutor` 总是 POST 它的查询，对该模板发 GET 在两个 release 上都答 `400 table/view not found`
  且实体为空（实测）；不带 `filter` 的 `adt_data_preview` 发送 `SELECT * FROM <entity>` 取表或视图的前几行，
  `adt_data_sql` 对裸 `SELECT <columns> FROM <entity>` 走同一条路由，并在本地投影所请求的列（带同样的
  select-list 字典修正）。完整 `SELECT` 正文也是 freestyle 拒绝后的回退，答 `route: ddic-statement`；
  255 字符的 freestyle 单行限制属于 freestyle 路由，不属于这条。
- freestyle 路由只接受一条语句。有些 release 用 Web Dynpro 数据预览来服务它，该后端只执行选择列表由
  字段名组成的聚合语句，并且**在换行处结束语句**；在 7.50 上实测，`OBJ_NAME` + 换行 + `LIKE` 到达时
  变成 `OBJ_NAMELIKE`，两行正文会答第二行的语法错误。abap-atlas 不为该后端改写语句：裸 `SELECT` 改走
  实体路由，带子句的语句则在同一个实体路由上以一条完整 `SELECT` 重试。该节点上的语句是一行、最多
  255 字符（`ABAP_MAX_CHAR_COUNT`），更长的语句根本无法运行：答 `E_SQL_UNSUPPORTED`，不是解析错误。
- `rowNumber` 是上限：服务会多答一行，答复按上限截断。

### 14.2 客户端应用的规则

`assertReadOnlySelect` 在发出任何内容之前运行。`details.gate` 为 `abap-atlas:sql`，`details.rule`
点名拒绝的规则：

| `rule` | 何时拒绝 |
| --- | --- |
| `empty` | 剥离字面量与注释后不再有代码 |
| `single-statement` | `;` 出现在除语句末尾之外的任何位置（末尾的 `;` 先被移除） |
| `sqlKeywords` | 该系统未启用的 DML/DDL 词作为整词出现 |
| `preview-write` | 预览路由上出现同样的词，任何配置都不允许 |
| `statement-shape` | 第一个词既不是 `SELECT` 也不是 `WITH`，也不是已启用的 DML/DDL 动词 |
| `order-desc` | `ORDER BY ... DESC`，预览解析器会拒绝它并把位置指向语句末尾 |
| `table-alias` | `FROM` 或 `JOIN` 给表起了别名，网关会答 "only one SELECT statement is allowed" |

匹配会识别字面量并按词边界判断，所以 `SELECT ';' FROM T000` 与名为 `created` 的列通过，而 `delete_flag`
不会被当作动词。拒绝会点名规则、触发它的词或片段，并说明没有发送任何内容。

### 14.3 边界

只有在改写可证明时才改写语句。否则按原样发出，或拒绝。代价最小、最忠实的修补先运行，release 接受的
候选即结束搜索。

| 改写 | 生效条件 |
| --- | --- |
| `semicolon` | 末尾一个 `;`（其后只有空白或注释）。别处的 `;` 仍触发 `single-statement` |
| `into` | 调用方自带的 `INTO` 目标：服务把语句包进 `INTO TABLE @DATA(...)`，所以粘贴的 Open SQL 语句不带这个修补会被拒。`FROM` 之前的 `INTO` 与目标被移除并保留 `FROM`；`FROM` 之后的剩余语句就是目标 |
| `up-to` | `UP TO n ROWS`。7.50 把 `UP TO` 读作名称列表的一部分（`... GROUP BY MANDT UP TO 5 ROWS` 答 *"the elements in the GROUP BY list must be separated using commas"*），所以该子句被移除，`n` 成为实际的 `rowNumber`；它收窄上限，绝不放宽 |
| `paren` | 预览的词法分析器无法按原样读取括号：全角括号、函数名与括号之间的空白，或括号紧贴名字。每个 release 都运行，且绝不改名 |
| `select-list` / `select-list-entity` | 实体没有的投影名被字典里最接近的列（80% 或更高）替换、被去掉，或者当什么都不存在时用实体自己的列填充投影 |

不改写、并以系统自己的拒绝或 `E_SQL_UNSUPPORTED` 作答的：聚合（`COUNT`、`SUM`、`MIN`、`MAX`、`AVG`
等）、`WITH`、`ORDER BY ... DESC`、表别名、连接、子查询、`UNION`、`FOR ALL ENTRIES`、`HAVING`，以及
放不进后端嵌入的单行 255 字符的任何语句。

`TOP n` 也不改写：ABAP Open SQL 没有 `TOP`，所以写它的语句在请求之前以 `E_ARGUMENTS` 作答，拒绝里
点名承载行数上限的 `rowNumber` 参数。

### 14.4 括号与空白

在 7.50 的 freestyle 预览上实测：`WHERE (MANDT = '100')` 被拒（`')' is required`），而
`WHERE ( MANDT = '100')` 能运行；`COUNT(*)` 能运行，而 `COUNT (*)` 被拒（`"(*)" is not allowed`）；
全角括号被读作名字的一部分。因此词法分析器把 `(NAME` 与 `NAME (` 各当作一个词元，修补是撤销这一点的
最小改动：全角括号变成 ASCII 一对，紧贴名字的左括号后插入一个空白，函数名与括号之间的空白被移除。
关键字在括号前保留空白，因为 `WHERE (` 是调用方写下的形式，也是能运行的形式。条件里的运算符、名字与
空白都不移动，所以修补后的语句仍是调用方写的那个意思。同一修补也作用于 DDIC 回退路由（`POST /datapreview/ddic`）；回退答复带 `rewritten: ["paren"]`、`note` 与发送的 `statement`。

### 14.5 同一套规则的其他位置

- `rewritten` 恰好出现在实际发出的语句与送来的语句不同时，`note` 说明改了什么；数组按应用顺序给每项
  修补命名（`semicolon`、`into`、`up-to`、`paren`、`select-list`、`select-list-entity`）。试过多个候选时，
  `attempts` 列出每个候选与 release 作答的状态（`original`、`select-list`、...），`rowNumber` 是实际
  使用的上限。拒绝会在自己的句子里列出这些尝试。
- **`E_SQL_UNSUPPORTED`** 是语句无论语法如何该 release 都无法运行时的拒绝：聚合、`WITH`，或宽于它嵌入
  的单行的语句。拒绝会点名限制与出路（用 `adt_data_preview` 读表或收窄列名）。
- 带 `filter` 的 `adt_data_preview` 拼出 `SELECT <columns> FROM <entity> WHERE <filter>`，走同一套修补与
  同一道闸门，所以那里的拒绝带同样的 `rule` 名；它的答复在 `statement` 下给出拼出的语句，freestyle 拒绝
  会回退到 `route: ddic-statement`。只给 `columns` 不给 `filter` 时留在实体路由：答复在这里投影到所请求
  的列。
