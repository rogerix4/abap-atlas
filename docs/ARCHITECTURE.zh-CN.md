[English](ARCHITECTURE.md) · **简体中文**

# 架构

一次调用由哪个模块作答、每个模块守住哪条规则，以及系统内 bridge 是如何构建与部署的。可配置的行为见
[配置](CONFIGURATION.zh-CN.md)，工作流程见 [开发](DEVELOPMENT.md)，同样结构的图见
[图](DIAGRAMS.zh-CN.md)。

## 1. 分层

包分两部分。薄 Node 宿主承载进程、MCP 传输与配置；原生核心承载工具目录、ADT 协议、策略与执行。

```text
MCP adapter    mcp/: binds tools, resources and prompts to the native server
Host state     core/: configuration discovery, inbound JWT auth, HTTP server
Primitives     kernel/: errors, outbound HTTP/HTTPS, log, version, process bridge
Native core    native/<platform>/: the native server: catalogue, ADT, policy, execution
```

宿主只有一个方向：`mcp` 与 `core` 使用 `kernel`，`cli` 把它们装配起来，`kernel` 不再 import 本仓库的
其它模块。`npm run arch:gate` 在静态导入图上断言这一点：`kernel` 处在最底层，图上没有环。原生核心不
import 宿主；宿主启动该二进制，两者以 JSON 行在 stdin/stdout 上通信，所以适配层背后的二进制可以单独
替换。

下面写的是宿主的 `src/` 源码布局。发布包里带的是编译后的 `dist/`，结构与它一一对应，只是 `.ts` 换成
`.js`；两棵树里的 `native/<platform>/` 都放该平台的原生可执行文件，运行时不再需要别的东西。

```text
src/
  index.ts             entry: serve / doctor / secret
  cli.ts               CLI dispatch, stdio/HTTP setup, host bridge wiring
  mcp/                 MCP adapter: server assembly, request forwarding
  core/                config discovery, inbound JWT auth, HTTP server
  kernel/              errors, outbound HTTP/HTTPS, log, version, RustServer IPC
  native/<platform>/   the native server and its manifest
```

## 2. 不变量

以下规则在代码中实现，并由离线测试覆盖。破坏其中一条是缺陷，不是权衡。

1. 写入前先持有 SAP 锁；handle 只来自 LOCK 应答，并立即持久化。
2. 回读写入的版本并比较。差异是失败，从不是警告。
3. 激活返回 `2xx` 不代表已激活；要重新读取未激活清单。
4. 检查只看到已保存的版本；请求体里的源码不会被检查。
5. 先读对象文档再读源码：读取已删除对象的源码会产生 dump，而不是 `404`。
6. 文本池的语言键是一个字符（经典文本池中 `1` 是中文）。
7. 可传输对象删除后仍保留 `TADIR` 行；只有 `$TMP` 行会消失。
8. `$TMP` 不需要传输请求。本服务器为自己工作创建的对象始终位于 `$TMP`。
9. 策略在工具入口执行；没有第二条可以绕过闸门的代码路径。
10. 出站凭据保存在纯 Rust 加密文件存储中（`adt_auth_login` / `secret set`），入站共享密钥使用引用
    （`env:`、`file:`），从不是明文。
11. 判定看身份，不看句子：异常 `type id`（`uriMappingError`、`ExceptionResourceNotFound`）、T100 的
    `msgid`/`msgno`、dump 的 error kind。消息文本随登录语言变化，因此没有任何结论从措辞得出。

## 3. 路由

ADT 够不到的一切都以 ABAP 形式运行在一个函数组里，经一个 SOAP-RFC 端点调用。bridge 是回退，从不是
首选。一个操作按以下顺序路由：

1. ADT，当该版本公布了对应的 collection。这是所有对象类型的默认路径。
2. 协议允许时，ADT 自身重试（接管过期锁、重拼投递类、刷新失效的锁 handle）。
3. bridge，仅当 ADT 回答端点不存在时：`405`、`501`，或异常 `type id` 为 `uriMappingError` /
   `ExceptionActionNotSupported`。

校验错误、权限应答或写入时的 `404` 是系统对这次请求的判定，按原样报告。

## 4. Bridge

有一类对象 ADT 没有资源：搜索帮助、屏幕、CUA 文档、SmartForm、Smart Style、事务码、增强点与 BAdI
实现。对这些对象，服务器在 `$TMP` 里装一个函数组，经 SOAP-RFC 调用。

### 4.1 安装

函数组、它的顶层 include 与每个区域一个远程启用模块在同一次请求中创建并激活；单独激活任一半都会
失败，因为函数组会生成 `SAPL<group>`。RFC 启用是对模块文档的一次 `PUT`，安装器因此留在 ADT 内，
只用一套凭据。被取消的激活依然回 `200`，所以判定看应答正文，不看状态码。只部署操作需要的区域，
且只在第一次。

### 4.2 一次调用

模块接收一个操作名与一个 JSON payload，回答状态、JSON 结果与版本。结果按组件名读取，新增一个组件
不会移动已有组件。bridge 调用无状态，也不带会话 cookie。

判据从不信任激活器自己的返回码。字典或 workbench 的激活，以对象离开未激活清单为准；`operation`
路线读应答里的 `active`。删除同样如此：SmartForm 看 `deleted`，增强看自己的 `gone` 探针，事务码看
`subrc`，字典看最后一个 `delete` 步。

### 4.3 ABAP 语法下限

桥代码会被复制进客户系统，所以必须能被 ADT 支持的最老内核（ABAP 7.31）接受。打包构建里的语法门禁
拒绝更新的语法（`VALUE`/`CONV`/`COND`、内联声明、`lines( )`、`strlen( )`、字符串模板、`&&`、
`WITH EMPTY KEY`），并给出应改用的语句。

### 4.4 修复

模块用一个常量回答 `VERSION`，该常量由安装器根据模块源码与共享 include 算出。SOAP fault 与版本不
匹配走同一条路径：确保函数组存在、写入 include、创建或覆盖模块、设置 RFC 标志、在同一次请求中激活
三个对象、重试一次。修复之后仍然 fault，说明模块已装上，是操作在系统内失败：答复为 `E_SAP` 并带上
fault 原文，指向该用户此刻在 ST22 的转储。

## 5. 工具表面

一个工具对应一个名词或一个动词；`action` 枚举把同一个名词下的多个动词收拢在一起。

| 形态 | 适用情形 |
| --- | --- |
| 一个名词加 `action` | 多个动词共享对象、值帮助、错误映射与应答形态 |
| 每个动词一个工具 | 每个动词携带不同文档，合成一个 schema 会在所有地方分支 |
| 按机制分开 | 独立使用的只读检查，而不是对对象的改动 |

每个工具和每个 action 在原生核心构建的目录里都有且只有一条记录，带 `kind`、`group`、`summary` 与
`status`。目录是 `adt_catalog_search` 的应答来源；核心会拒绝点名不存在工具或 action 的调用。

目录与列表是两个不同的集合。`tools/list` 只带核心工具集，也就是会话几乎每次调用都要用的那些（`adt_help`、
`adt_invoke` 与 `adt_catalog_search` 都在其中），因为列表里的 schema
每次请求都要付费；其余工具保留目录记录、限制与校验，参数由 `adt_help` 按需给出，调用走 `adt_invoke`。
直接用折叠工具自己的名字调用会被 `E_UNKNOWN` 拒绝，并把 `adt_invoke` 与发现调用点名出来。

工具声明 `annotations`（`readOnlyHint`、`destructiveHint`、`idempotentHint`、`openWorldHint`）与
`outputSchema`。每个应答都携带符合该 schema 的 `structuredContent` 对象，因为严格校验的 MCP
宿主会拒绝缺少它的结果。concise 应答在 `content[].text` 给紧凑自包含摘要，`structuredContent`
为完整 JSON 文档（预算为 `output.maxBytes` 的一半）；读工具接受
`responseFormat: "concise" | "detailed"`（默认 `concise`），`detailed`（写工具的默认）同时把完整
文档放进 `content[].text`。`server.output.format` 决定文本是 JSON 还是 Markdown，
`server.output.maxBytes`（默认 96000）限制每个通道并在超限时带 `truncated` 与 `nextAction`；
`isError` 应答在 `structuredContent` 中携带错误信封。没有工具接受 `format` 参数。

### 5.1 资源与 prompt

```text
adt-atlas://{system}/discovery
adt-atlas://{system}/{type}/{name}
adt-atlas://{system}/{type}/{name}/source
adt-atlas://{system}/{type}/{name}/outline
```

scheme 是 `adt-atlas` 而不是 `adt`：SAP 自己的 ADT 服务器用 `adt://` 表示它的虚拟文件系统，而一个
客户端每个 scheme 只允许一个提供者。应答里出现的 `adt://` 链接来自 SAP。

内置三个 prompt：`adt_review`、`adt_implement_from_fs`、`adt_explain`。

## 6. 往返次数

| 规则 | 实现 |
| --- | --- |
| 一次调用回答一个任务，而不是一个端点 | 编排工具取回元数据、源码、大纲与状态，再合并成一次应答 |
| ADT 没有批量端点时在服务器端批量 | 检查与激活接受对象数组，在调用内部逐个提交 |
| 只回答被问到的内容 | `maxBytes`、`maxResults`、`offset`、`limit` |
| 缓存两次调用之间不可能变的东西 | discovery 10 分钟；对象元数据与源码读取目前不缓存（`metadataTtlMs` 与 `sourceTtlMs` 被接受并由 `adt_system_info` 报告，但本构建还不做条件源码读取） |
| 一次应答里不取同一个对象两次 | 正在进行的 GET 会被复用 |
| 保护上下文 | 每次应答有上限；宁可少给条目，也不给被截断的文本 |
| 控制节奏 | 每个系统一个并发上限与一个令牌桶；`429` 按 `Retry-After` 暂停该系统 |

## 7. 稳定性

### 7.1 锁

每个对象一把 SAP 锁，由多条路径共享：一个类的主源码与它的 include 是同一个对象。锁是引用计数的，
解锁等一秒并重新检查计数，失败的写入立即解锁并等待应答。其他会话持有的锁回答 `E_LOCKED` 并给出
清除它的动作；没有 handle 的残留锁只能靠会话超时或 `SM12` 清除，`adt_lock action=gc_run` 会说明
属于哪种情况。

### 7.2 会话

每个系统一个 cookie jar 与一个 CSRF 令牌。带新令牌的 `403` 触发一次刷新与一次重试。连续三次 `401`
会封锁该系统直到 `adt_session_reset`，因此错误凭据不会把账号锁死。

令牌在需要它的那个请求的会话类型中获取：令牌只在签发它的会话中被接受。无状态获取会丢掉
`sap-contextid`，因此一旦有状态读取建立了上下文，无状态取到的令牌就属于另一个会话，8.16 会对冷进程
的每次写入回答 `403` 与 CSRF 校验失败。因此预检会发送上下文。
每个请求都带一个唯一的 `sap-adt-request-id` 头（官方客户端为每个请求生成一个）；请求自带该头时保留它，
同一请求的媒体类型重试复用同一个 id。

### 7.3 写入与回读

`adt_object_write` 加锁、写入源码、释放锁，再回读存储的版本。答复带 `verified`、`sha256Sent` 与
`sha256Read`；不一致时带 `firstDivergence`，而不是报告成功。本构建未实现条件写入（`If-Match` /
`E_STALE_WRITE`）：需要防范并发修改的调用方先读对象、确认版本，再写入并核对回读结果。

### 7.4 传输

可传输包中的对象需要绑定到它的请求，写入边界会重新校验这个绑定；没有绑定时回答
`E_TRANSPORT_REQUIRED`。服务器从不自行挑选请求。

### 7.5 网络

连接、普通与长任务超时是分开的；激活、ATC、ABAP Unit 与生成的报表使用长档。只有 GET 与 HEAD 会在
`502`、`503`、`504` 与连接重置时重试两次。写入永不重放。写入上下文（对象 URI、锁 handle、请求号、
截止时间）由服务器构建，绝不从调用参数拼装。

### 7.6 错误

一次拒绝的形状是 `{ok: false, code, message, nextAction?, details?}`。`message` 只有一行，补救动作放在
`nextAction`；不知道补救的处理器就留给“每个码一句”的那张表。

码在检查条件的地方定下，事后绝不从句子里读出来：SAP 的文本按客户端登录语言返回。答复边界取生产者写下的
前导 `E_...` 码，无论它是什么；句子后面提到的码只有在边界封闭清单包含它时才读取，没有点名任何码的文本
答 `E_TOOL_ERROR`。宿主自身的失败在 `src/kernel/errors.ts` 的封闭联合里声明；原生答复能带的码是其处理器
写下的字符串。

下表按“码在哪里定”归组当前源码写出的码；它是一张映射，不是词汇表的定义。完整清单为 `src/kernel/errors.ts`
的 `ErrorCode` 联合，以及私有 core 仓库里 `crates/atlas-server/src/serve.rs` 的 `KNOWN_CODES`、`ErrorCode`
变体与 `crates/atlas-server/src/`、`crates/atlas-core/src/` 下各处理器的字面量。声明在清单中、但当前没有
任何处理器写出的码不能成为答复的 `code`：宿主联合会声明一些当前无人构造的码（例如 `E_CAPABILITY_MISSING`、`E_TRANSPORT_FORBIDDEN`、
`E_VERIFY_MISMATCH` 与 `E_BRIDGE_STALE`），`KNOWN_CODES` 也认得几个当前没有处理器写出的词元
（`E_TRANSPORT_LOCKED`、`E_TRANSPORT_ORPHAN`、`E_DUMP_NOT_FOUND`、`E_INVALID_KEY`、`E_UNKNOWN_OPERATION`）；
bridge 的转储与未知操作路径在构建答复前已把 `E_DUMP_NOT_FOUND`、`E_INVALID_KEY` 与 `E_UNKNOWN_OPERATION`
转换为 `E_NOT_FOUND` 与 `E_BRIDGE`。

| 码在哪里定 | 码 |
| --- | --- |
| 调用自身的形状 | `E_ARGUMENTS`、`E_INVALID_ARGUMENT`、`E_CONFIRMATION`、`E_UNKNOWN_SYSTEM`、`E_UNKNOWN` |
| 调用生命周期或本服务器自身状态 | `E_CANCELLED`、`E_SESSION_BUSY`、`E_IO` |
| 本次部署的策略 | `E_POLICY`、`E_CAPABILITY_DISABLED`、`E_MODE_FORBIDDEN`、`E_OBJECT_FORBIDDEN`、`E_PACKAGE_FORBIDDEN`、`E_NAMESPACE_FORBIDDEN`、`E_DESTINATION_FORBIDDEN` |
| 对象锁 | `E_LOCKED` |
| 传输组织器 | `E_TRANSPORT_REQUIRED`、`E_TRANSPORT_CONSENT`、`E_TRANSPORT_RELEASED`、`E_TRANSPORT_TASK`、`E_TRANSPORT_CHECK`、`E_SOLMAN` |
| ABAP 系统的答复 | `E_SAP`、`E_REMOTE`、`E_AUTH`、`E_AUTH_NEEDED`、`E_AUTH_REJECTED`、`E_NOT_FOUND`、`E_NOT_ADVERTISED`、`E_SQL_REFUSED`、`E_SQL_UNSUPPORTED`、`E_PAYLOAD`、`E_BRIDGE`、`E_ACTIVATION`、`E_UNSUPPORTED`、`E_NOT_EDITABLE`、`E_SESSION`、`E_CSRF`、`E_RATE_LIMITED` |
| 出站传输 | `E_NETWORK`、`E_TIMEOUT` |
| 加载配置 | `E_CONFIG`、`E_NOT_FOUND`、`E_UNKNOWN_SYSTEM`、`E_INVALID_ARGUMENT`、`E_AUTH` |
| 答复边界 | `E_TOOL_ERROR`、`E_INTERNAL` |

`E_SAP` 表示 ABAP 系统回答了一个错误，SAP 自己的文本与消息号在 `message` 与 `details` 中原样保留。
发布方自己给出的拒绝按其状态给码：`401` 与 `403` 回 `E_AUTH`，`423` 回 `E_LOCKED`，其余状态回
`E_REMOTE`。参数拒绝带 `details.expected`；策略拒绝带 `details.gate`，写明是哪一条键定的。引用了另一次
拒绝的句子只保留被引句子的第一行，因此结尾的补救动作一定是外层那一条。`E_TOOL_ERROR` 是边界的兜底，
表示这次拒绝的生产者没有写码。缺少已公布的集合、能力或模板的 release 或可选组件在发送前答 `E_NOT_ADVERTISED`；`E_CAPABILITY_MISSING` 是历史码，没有处理器会因缺能力产出它。

`E_INTERNAL` 表示本服务器有缺陷，而不是系统应答：宿主把它指派给逃出工具边界的普通 JavaScript 错误，
原生服务器把它指派给自身调用方期望形状不符的内部答复。裸的 `throw new Error` 只允许在边界会转换它的
地方出现，其上一行用 `// internal-invariant: <why>` 说明原因。

### 7.7 可观测性

`adt_http_log` 返回本服务器最近的交换：方法、脱敏后的路径与查询、状态、耗时、媒体类型与脱敏正文。
它是服务器自己的请求日志，不是 ABAP 运行时跟踪。日志从不保存 header。正文按媒体类型解析（XML 给树、
JSON 给对象），只保留前 512 个字符，可解析的片段会注明已截断；解析不了的给文本片段。日志在内存中，只保留
最近 5000 条（`http.traceSize`），进程启动时为空；`ring` 报告当前持有量与为空的原因。

`doctor` 打印配置路径、主系统、每个系统生效的策略、台账与备份根目录以及一行连通性结果（或导致失败的错误码），然后释放本进程持有的锁。

### 7.8 证明删除

删除是对系统的一个断言，因此用两个证人确认两次：对象文档与源码读取都报告对象已不存在，两轮之间
清空缓存。不带包引用的文档不是一个对象：类型注册表会为仓库已不认识的名称提供一个 stub。`404` 会被
短暂缓存，让一次突发检查合并，同时不会让"不存在"粘住。回读在任何内容被报告为完成之前运行，因此
熬过调用的对象会被报告为仍存在，并可以重试。

### 7.9 并发请求，每个系统一次一个交互

native 服务器一次读取一条 JSON-RPC 消息，但把每个请求交给一个工作线程，因此管线化的 stdio 帧或
共享同一主机身份的并行 HTTP 请求会并行运行（同时在途不超过 32 个）。每个答案携带自己的 `id`，
所以后发的请求可以先回答，调用方仍然能配对。不涉及系统的请求（`tools/list`、`adt_help`、
`adt_system_list`）以及发往不同系统的请求同时运行。发往同一系统的请求轮流进行：该系统的 cookie 罐
与 CSRF 令牌在同一把锁后面，因此第二个调用会等在途的那次交互结束，而不是把同一个令牌用两次。
处理器若回头访问自己所在的系统，就会等在自己持有的锁上，因此改为以 `E_SESSION_BUSY` 拒绝。
长时间的等待（最久的是登录表单）只占住某一个系统的锁；`http.rateLimit` 与每系统并发上限限制的
是出站 SAP 调用，不是入站请求。`xtask bench` 测量这些本地往返，让代价可见而不是靠猜。

## 8. 审计台账与备份

每个变更都会追加到本地台账。它不是策略闸门，也没有工具回读它；它只用于事后追溯一次改动。目录结构、
记录字段、备份文件集与保留规则见 [配置第 7 节](CONFIGURATION.zh-CN.md#7-审计台账与备份)。

## 9. 策略模型

策略属于系统，而不是服务器：同一个进程里，开发系统可以可写而生产系统只读。根 `policy` 是模板，
`systems[].policy` 只写差异，两者在加载时合并进该系统自己的副本。模式矩阵与写入范围的键见
[配置](CONFIGURATION.zh-CN.md)。
