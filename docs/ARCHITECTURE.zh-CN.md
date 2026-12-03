[English](ARCHITECTURE.md) · **简体中文**

# 架构

一次调用由哪个模块作答、每个模块守住哪条规则，以及系统内 bridge 是如何构建与部署的。可配置的行为见
[配置](CONFIGURATION.zh-CN.md)，工作流程见 [开发](DEVELOPMENT.md)，同样结构的图见
[图](DIAGRAMS.zh-CN.md)。

## 1. 分层

```text
MCP surface     mcp/: server assembly, catalogue, field schemas and answers, call gate,
                resources, prompts
Feature         features/<domain>/: one folder per chapter of docs/CAPABILITY.md; the ADT or
                bridge resource and its tool registration live side by side
Wire            sap/: session (cookie + CSRF), discovery, URI registry, XML, refusals,
                SOAP, passport, contract documents
Server state    core/: configuration, policy, locks, workspace, feature switches, inbound HTTP
Object view     domain/: read-back verification, transport arming, bridge provisioning,
                journal, delete backups
Primitives      kernel/: errors, text, HTML, log, version, rate limit
```

依赖只有一个方向：`mcp -> features -> sap -> kernel`。`features` 与 `sap` 可以用 `core`、`domain` 与
`kernel`，反向的 import 不存在。`npm run arch:gate` 在静态导入图上断言这一点：`kernel` 不 import 任何
在它之上的模块，协议模块不 import `mcp/`，图上没有环。`() => import(...)` 这样的 thunk 不算一条边。

```text
src/
  index.ts             entry: serve or doctor
  mcp/                 server.ts, catalog-data.ts, shared.ts, gate.ts, journaling.ts,
                       intent.ts, resources.ts
  features/            one folder per chapter of docs/CAPABILITY.md
    object/            lifecycle: read, write, activate, delete, AFF, lock, packages, RAP
    ddic/ cds/ enhancement/ transport/ quality/ runtime/ data/ cloud/ repository/ source/ bridge/
      <area>.ts        the ADT or bridge resource itself
      tools/<area>.ts  the tool registration for that resource
  sap/                 http, session, discovery, uri, xml, messages, refusal, soap, passport,
                       contract, typeregistry, officialresources
  core/                config, systems, policy, lock, workspace, features, http-server, auth, scheme
  domain/              read-back verification, transport arming, bridge provisioning, journal,
                       delete backups, object views
  kernel/              errors, text, html, log, version, ratelimit
  abap/                the ABAP the bridge installs, one file per object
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
10. 凭据是引用（`env:`、`file:`、`keychain:`），从不是明文。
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

### 4.1 对象布局

| 对象 | 生命周期 | 内容 |
| --- | --- | --- |
| `ZBC_ATLAS_BRIDGE` | 每系统一个 | `$TMP` 中的函数组，承载下面两个对象 |
| `LZBC_ATLAS_BRIDGETOP` | 每次 handler 生成 | 顶层 include：`lcl_json`、请求类型、每个已移植区域一个本地类 |
| `ZBC_ATLAS_BRIDGE_<AREA>` | 每区域一个 | 远程启用的模块：回答 `VERSION`，读取请求，按 `IV_OPERATION` 分派 |

ABAP 把函数组的每个 include 编译进同一个函数池，因此顶层 include 里的本地类对所有模块可见。

安装受三条约束：

- 函数组、它的 include 与模块在同一次请求中激活：函数组生成 `SAPL<group>`，单独激活任一半都会失败
  （`A class already exists`、`Type ... is unknown`）。
- RFC 启用是文档属性（`fmodule:processingType="rfc"`），一次 `PUT` 即可设置；不需要
  `RPY_FUNCTIONMODULE_INSERT`，安装器因此留在 ADT 内，只用一套凭据。
- 被取消的激活依然回 `200`，所以判定看应答正文，不看状态码。

### 4.2 协议

```text
IMPORTING  iv_operation TYPE string        'SCREEN.READ'
           iv_payload   TYPE string        '{"program":"SAPLSPO1","screen":"0100"}'
EXPORTING  ev_status    TYPE string        'OK' | 'E_PAYLOAD' | 'E_UNKNOWN_OPERATION'
           ev_result    TYPE string        '{"readSubrc":0,"header":{...},"fields":[...]}'
           ev_version   TYPE string        '<16 hex>'
```

- `iv_payload` 是一个 JSON 对象，反序列化为该区域声明的请求类型。位置数组在调用前被拒绝，因为它会
  以全空字段的形式落进 ABAP 结构。
- `ev_result` 是每个操作一个类型化结构的 JSON，按组件名读取。值里可以出现任意字符，新增一个组件
  不会移动别的组件。
- `ev_version` 搭载在每个应答上，因此"运行的是这份客户端写下的代码吗"不需要额外往返。

### 4.3 ABAP 语法下限

桥代码会被复制进客户系统，所以必须能被 ADT 支持的最老内核（ABAP 7.31）接受。`npm run abap:gate`
拒绝更新的语法（`VALUE`/`CONV`/`COND`、内联声明、`lines( )`、`strlen( )`、字符串模板、`&&`、
`WITH EMPTY KEY`），并给出应改用的语句。

两条 Unicode 内核上的约束：`DESCRIBE FIELD ... LENGTH` 需要模式附加项，而 `IN CHARACTER MODE` 对
`string` 会被拒绝，因此字符长度统一走 `lcl_json=>text_length`；`dref->*` 自 7.40 起才能当一般表达式，
所以模块先把它赋给字段符号。

### 4.4 版本

模块用一个常量回答 `VERSION`，该常量由安装器算出：

```text
version = sha256( <module source as uploaded> + <top include hash> )[:16]
```

文件里保留 `@VERSION@` 占位符由安装器替换，因此磁盘上的文件保持稳定，而哈希没有不动点。共享 include
一改，所有模块同时过期，这正是它应有的含义：`lcl_json` 与请求类型是每个模块都在用的行为。

SOAP fault（无模块、未启用 RFC）与版本不匹配走同一条修复路径：确保函数组存在、写入 include、创建或
覆盖模块、设置 RFC 标志、在同一次请求中激活三个对象、重试一次。修复之后仍然 fault，说明模块已装上，
是操作在系统内失败：答复为 `E_SAP` 并带上 fault 原文，指向该用户此刻在 ST22 的转储。

只部署操作需要的区域，且只在第一次。读屏幕的进程只持有一个模块；热进程不付 `VERSION` 探测的开销，
因为已验证的代号被记住。

### 4.5 源码真相

`src/abap/function/<module>.func.abap` 就是该模块的源码。除 `TABLE.DUMP` 外所有区域都已移植；该区域的
`SELECT` 引用的列只在运行期存在，所以只有它保持生成。已移植区域的 handler 体是空的：文件是它 ABAP
的唯一副本。`test/bridge-catalog.test.ts` 把这份清单和各模块的 `op:` 字面量对齐，并断言已移植区域不带
body。

注册表是惰性构建的：`src/features/bridge/bridgecatalog.ts` 为每个操作存一个 `() => import(...)`，因此
`ops( )`、路由、能力闸门与名称检查都从一个静态列表作答，而不求值任何 handler 模块。

bridge 调用是无状态且不带会话的：`callSoap` 不发送 cookie。cookie jar 里存着 ADT 会话的
`sap-contextid`，加入该上下文会从激活前加载的程序缓冲区作答，因此被重写的模块会一直返回旧的
`c_version` 直到进程结束。

| 来源 | 请求形态 | ABAP 形态 |
| --- | --- | --- |
| 移植 | 区域请求类型的 JSON 对象 | 顶层 include 中的本地类；模块是一个 `FUNCTION` 块 |
| 生成 | 位置式 `string_table` 字段 | 每个操作一个 `FORM`，按版本生成 |

### 4.6 设计接受的约束

| 事实 | 后果 |
| --- | --- |
| 只有远程启用的模块能经 SOAP-RFC 调用 | 安装器设置 `processingType="rfc"` |
| 模块名 30 个字符，函数组前缀占 17 个 | 区域名最多 13 个字符（`bridgeAreaOf` 拒绝更长的） |
| 函数组需要自身激活 | include、模块与函数组在同一次请求中激活 |
| RFC 的 `RESPONSE` 是一组扁平字符串 | 记录以 `tag~a~b` 字符串装进一个 JSON 数组 |
| 顶层 include 被每个模块共享 | 一个区域的本地类可以打断其他所有区域，因此它必须在最老版本上编译通过 |
| RFC 应答是 XML 转义文本 | 客户端先解码实体，再解析记录数组 |

### 4.7 桥类型的路由表

有一类对象的 ADT 根本没有资源：搜索帮助、屏幕、CUA 文档、SmartForm、Smart Style、事务码、增强点与
BAdI 实现。`/sap/bc/adt/activation` 靠版本的 URI 映射表定位对象，对这些类型它连地址都没有。

`domain/bridgetypes.ts` 是这张知识的唯一出处，一个类型一行：

| 成员 | 含义 |
| --- | --- |
| `type` | 工具看到的对象形态；没有 ADT 资源时 `collection` 为空字符串 |
| `verbs` | 通用工具里诚实的动词：`create`、`read`、`write`、`delete`、`activate` |
| `identify` | 名字到身份；屏幕是 `[程序 40][屏幕 4]` 的键，不是仓库名 |
| `activate` | `dictionary`（`DDIF_*_ACTIVATE`）、`workbench`（`RS_WORKING_OBJECTS_ACTIVATE`）或 `operation` |
| `read` | 一条桥操作给出的文档（Form Builder XML、样式 asXML） |
| `remove` | 一条桥操作、它的 payload 与它的判据 |

三条路径读它，各自只问一件事：`activateObjects` 问 `activationRouteOf`，`deleteObject` 与
`adt_object_delete` 问 `bridgeDeleteRouteOf`，`readSource` 问 `bridgeReadRouteOf`；通用身份入口
`objectIdentity` 问 `bridgeType`。动词与路由必须同时存在，因此行里不会有"声明了却做不到"的动词；
`test/bridgetypes.test.ts` 把这条钉住。

判据不信任激活器自己的返回码：字典与 workbench 路线要求对象离开未激活清单（`DWINACTIV`），
`operation` 路线读应答里的 `active`。删除的判据写在行里：SmartForm 看 `deleted`，增强看模块自己的
`gone` 探针，事务码看 `subrc`，字典看最后一个 `delete`/`delete2` 步（`2` 等于本来就没有）。

## 5. 工具表面

一个工具对应一个名词或一个动词；`action` 枚举把同一个名词下的多个动词收拢在一起。

| 形态 | 适用情形 |
| --- | --- |
| 一个名词加 `action` | 多个动词共享对象、值帮助、错误映射与应答形态 |
| 每个动词一个工具 | 每个动词携带不同文档，合成一个 schema 会在所有地方分支 |
| 按机制分开 | 独立使用的只读检查，而不是对对象的改动 |

每个工具和每个 action 在 `src/mcp/catalog-data.ts` 中都有且只有一条记录，带 `kind`、`group`、
`summary` 与 `status`。catalog 既是 `adt_catalog_search` 的应答来源，也是文档闸门比对的对象：有代码
没记录与有记录没代码都算失败。

工具声明 `annotations`（`readOnlyHint`、`destructiveHint`、`idempotentHint`、`openWorldHint`）。没有
工具声明 `outputSchema`：每个工具按 `server.output.format` 回答 Markdown 或 JSON，那份文档就是应答
正文。一次应答只携带一种表示。没有工具接受 `format` 参数，由部署决定一次。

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
| 缓存两次调用之间不可能变的东西 | discovery 10 分钟，对象元数据 60 秒，源码按存储的 ETag 做条件 GET |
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

### 7.3 条件写入

`adt_object_write` 接受期望的 ETag 并发送 `If-Match`；`412` 回答 `E_STALE_WRITE`，而不是覆盖一份没人
读过的草稿。写入替换的是未激活版本，因此匹配的标签是未激活版本的标签。拒绝信息会列出两个版本，
调用方因此能区分并发编辑与未读草稿。成功的写入返回系统当前持有的标签，因此条件写入可以连续链式
执行，中间不需要读取。

### 7.4 传输

可传输包中的对象需要绑定的请求。`adt_transport action=arm` 把一个请求绑定到一个对象并带 TTL，写入
边界会重新校验，缺少请求回答 `E_TRANSPORT_REQUIRED`。服务器从不自行挑选请求。

### 7.5 网络

连接、普通与长任务超时是分开的；激活、ATC、ABAP Unit 与生成的报表使用长档。只有 GET 与 HEAD 会在
`502`、`503`、`504` 与连接重置时重试两次。写入永不重放。写入上下文（对象 URI、锁 handle、请求号、
截止时间）由服务器构建，绝不从调用参数拼装。

### 7.6 错误

错误码是 `src/kernel/errors.ts` 中的封闭联合；新的失败必须先在那里命名。每个错误携带一个
`nextAction`。SAP 的原始文本与消息号原样保存在 `details` 中，从不翻译，也从不被猜测替换。

`E_SAP` 表示 ABAP 系统回答了一个错误。`E_INTERNAL` 是服务器自己指派的唯一错误码：一个普通
JavaScript 错误逃出了工具边界，因此这是本服务器的缺陷，而不是系统应答。裸的 `throw new Error` 只允许
在边界会转换它的地方出现，其上一行用 `// internal-invariant: <why>` 说明原因；缺少该标记会被错误
契约闸门报告。

### 7.7 可观测性

`adt_http_log` 返回本服务器最近的交换：方法、脱敏后的路径与查询、状态、耗时、媒体类型与脱敏正文。
它是服务器自己的请求日志，不是 ABAP 运行时跟踪。日志从不保存 header。正文按媒体类型解析（XML 给树、
JSON 给对象），只保留前 2 KB，可解析的片段会注明被截断；解析不了的给文本片段。日志在内存中，只保留
最近 5000 条（`http.traceSize`），进程启动时为空；`ring` 报告当前持有量与为空的原因。

`doctor` 打印配置路径、每个系统生效的策略、台账与备份根目录以及连通性摘要，然后释放本进程持有的锁。

### 7.8 证明删除

删除是对系统的一个断言，因此用两个证人确认两次：对象文档与源码读取都报告对象已不存在，两轮之间
清空缓存。不带包引用的文档不是一个对象：类型注册表会为仓库已不认识的名称提供一个 stub。`404` 会被
短暂缓存，让一次突发检查合并，同时不会让"不存在"粘住。回读在任何内容被报告为完成之前运行，因此
熬过调用的对象会被报告为仍存在，并可以重试。

## 8. 审计台账与备份

每个变更都会追加到本地台账。它不是策略闸门，也没有工具回读它；它只用于事后追溯一次改动。目录结构、
记录字段、备份文件集与保留规则见 [配置第 7 节](CONFIGURATION.zh-CN.md#7-审计台账与备份)。

## 9. 策略模型

策略属于系统，而不是服务器：同一个进程里，开发系统可以可写而生产系统只读。根 `policy` 是模板，
`systems[].policy` 只写差异，两者在加载时合并进该系统自己的副本。模式矩阵与写入范围的键见
[配置](CONFIGURATION.zh-CN.md)。
