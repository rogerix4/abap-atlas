[English](CONFIGURATION.md) · **简体中文**

# 配置


`abap-atlas` 读取一个带注释的 JSON 文件。查找顺序如下：

1. `--config <path>` 传入的路径
2. `ABAP_ATLAS_CONFIG` 中的路径
3. 工作目录下的 `abap-atlas.config.jsonc`，然后是 `abap-atlas.config.json`
4. `~/.abap-atlas/config.jsonc`

`--system <id>` 选定本进程的主系统（它成为 `startSystems` 的唯一一项）；该 id 在启动时校验，所以写错会失败，而不是静默地跑在第一个系统上。

文件接受注释和尾随逗号。该文件从不提交：它保存真实主机和凭据引用。请从
[`abap-atlas.config.example.jsonc`](../abap-atlas.config.example.jsonc) 开始。

```bash
cp abap-atlas.config.example.jsonc abap-atlas.config.jsonc
abap-atlas doctor          # connect to every system and print its effective policy
```

`doctor` 是检查文件最快的方式：它解析凭据、建立连接，并打印配置路径、主系统、每个系统在合并之后得到的有效策略、该系统的台账与备份根目录，以及一行连通性结果；只要有系统失败就以非零状态退出。
如果某一行里缺少某个 capability，说明是合并过程或 mode 把它去掉了。

## 1. 顶层键

| 键              | 类型     | 默认值                      | 含义 |
| --------------- | -------- | --------------------------- | --- |
| `startSystems` | string[] | `[]`（全部） | 本进程**启动**的系统 id，按顺序；第一个是主系统，省略 `system` 的工具调用由它应答，`[]` 启动所有已配置系统。每一项都是 `systems[].id`；没有任何工具（包括 `adt_object_delete`）要求必须显式给系统 |
| `systems`       | array    | 必填                        | 每个 SAP 客户端一项 |
| `policy`        | object   | 见下文                      | 每个系统都继承的默认值 |
| `http`          | object   | 见下文                      | 传输超时与并发 |
| `server`        | object   | stdio、loopback、无入站认证 | 传输、监听与入站认证。见下文 `server` 一节 |
| `store`         | object   | 平台数据目录                | 每系统的台账与删除备份：`root` 是根目录 |
| `exclude`       | string[] | `[]`                        | 本部署完全不提供的工具：命中项不会被注册，因此永远不会出现在 `tools/list` 中 |
| `cache`         | object   | 见下文                      | discovery 缓存的存活时间（源码与元数据 TTL 键为兼容而保留） |
| `wire`          | object   | 直连真实系统                | 交换字节从哪里来：`replay` 从目录取出应答、不开 socket，`record` 把每次交换写进目录。两者都用于离线工作；命令行的 `--record`、`--replay` 覆盖这一段 |

未知键被忽略而不是拒绝，所以升级后的部署不会因为一个消失的设置而启动不了。`startSystems` 是决定跑哪些系统的唯一键：省略 `system` 的调用交给主系统，即列表里的第一个 id（例外是 `adt_system_list` 本身：省略 `system` 时它只列出可选 id）。

## 2. `systems[]`

| 键      | 类型   | 含义 |
| ------- | ------ | --- |
| `id`    | string | 稳定名称。这就是工具接受为 `system` 的值 |
| `label` | string | 供人阅读的自由文本 |
| `sid`   | string | 可选的三字符系统 id。`adt_system_facts` 和启动行会报告它；未提供时从系统读取 |
| `mode` | `dev` \| `qas` \| `prd` | 该系统能做什么的硬上限 |
| `endpoint.url` | string | ADT 基础 URL，结尾不带斜杠 |
| `endpoint.client` | string | SAP 客户端 |
| `endpoint.language` | string | 本会话的登录语言：一字代码（`E`、`D`、`1`）或两字母 ISO 代码（`EN`、`DE`、`ZH`） —— SAP 自己按 `T002` 解析，这里会统一折成大写。**不写**则不发送 `sap-language`，会话就是登录用户自己的语言。本客户端每个请求都走它，因此它决定读取答复用哪种语言，也决定写入记录的对象主语言 |
| `endpoint.systemType` | `onprem` \| `cloud` | 给系统打标签，`adt_system_info` 会报告它。它同时决定 `oauth2` 能不能用：客户端凭据令牌标识的是应用，而 onprem 系统登录的是人，所以 `onprem` 条目写 `oauth2` 会在加载时被拒绝，那里该写 `basic` |
| `endpoint.limits` | object | 为该系统覆盖 `http.rateLimit`：`requestsPerSecond`、`burst` 和 `maxConcurrency` |
| `auth.type` | `basic` \| `oauth2` \| `bearer` | 本服务器如何向该系统登录。默认 `basic` |
| `auth` | 省略 | 与 `{ "type": "basic" }` 相同 |
| `auth.tokenUrl` / `auth.scope` | string | 仅 `oauth2`：令牌端点与 scope。客户端 id 与 secret 跟其他凭据一样，由登录表单问一次 |
| `policy` | object | 覆盖顶层默认值 |
| `preview.repairSelectList` | boolean | `true` | 预览拒绝的 select list 列名会被修正后重跑：与现有列相似度超过 80% 的直接替换（答案的 `fixedFields` 写明改成哪一列），否则移除（`removedFields`）。设为 `false` 则直接把 SAP 的拒绝报给调用方 |
| `preview.timeoutMs` | number | `120000` | 数据预览类工具的逐请求超时（毫秒）。非正值则沿用会话的长超时预算（`http.longTimeoutMs`） |
| `include` / `exclude` | string[] | 该系统可选使用的工具名过滤器 |

未知的 `mode` 按 `prd` 处理。因此写错只会让系统更严格，绝不会更宽松。


## 3. 模式

`mode` 是白名单，不是提示。mode 未列出的 capability 即使配置把它打开也会被拒绝。这正是防止一份复制粘贴来的
`"write": true` 把生产环境变成可写的原因。

| Capability     | `dev` | `qas` | `prd` |
| -------------- | ----- | ----- | --- |
| `read`         | yes   | yes   | yes |
| `write`        | yes   | no    | no |
| `activate`     | yes   | yes   | no |
| `data_preview` | yes   | yes   | yes |
| `sql`          | yes   | yes   | no    |
| `bridge`       | yes   | yes   | yes |

`sql` 默认开启，因为单靠这个开关并不能写入：一条语句可以使用哪些 DML/DDL 词由
`policy.sqlKeywords` 决定，它在每种 mode 下都从空开始。检查先剥离字面量和注释，然后逐词比较，所以一个单独出现的
`DELETE` 会在请求离开本进程之前被拒绝，并且答复会点出它，而名为 `delete_flag` 的列只是数据。
`data_preview` 无法替代它：不开 `sql` 时预览只接受表名或视图名加行数，或者对这一个实体加 `filter`，不能有连接、不能有聚合。

系统内 bridge 是唯一一处读取仍然需要写入能力的地方：没有 ADT 资源的界面由 `$TMP` 函数组中的一个 ABAP 模块来服务，所以
bridge 必须先安装它才能作答。该安装需要 `write` **或** `activate`，以及允许其中之一的 mode，这意味着它在
`dev` 和 `qas` 上可用，而在 `prd` 上会在发送任何请求之前被拒绝。`qas` 之所以符合条件，是因为激活对象正是质量客户端的用途，
即使自由写入不是。

释放传输请求有单独的开关 `policy.capabilities.allowReleaseTransport`，它在包括 `dev` 在内的每个 mode 里都是关闭的。
开关关闭时 `adt_transport action=release` 会在读取请求之前拒绝，所以释放只发生在明确打开它的配置里。

另外三个开关管的是其余不可逆的动作，默认同样关闭：

| 开关 | 默认 | 它允许什么 |
| --- | --- | --- |
| `allowReleaseTransport` | `false` | `adt_transport action=release` |
| `allowDeleteTransport` | `false` | `adt_transport action=delete`（`adt_transport_delete` 工具） |
| `allowDeletePackage` | `false` | `adt_package action=delete`（`adt_package_delete` 工具） |
| `allowTadirDelete` | `false` | 删掉不是本地 `$TMP` 的 `TADIR` 行（`adt_tadir_sweep` 的 `dryRun=false`、`adt_object_delete` 的 `purgeOrphan`） |

`allowTadirDelete` 沿用 SAP 自己的切法：`$TMP` 的目录行随对象一起删；记录变更的包的目录行保留到拥有它的
请求释放结算，通常/8.16 只打删除标记（`DELFLAG = 'X'`），7.50 某些删除路径（实测 ADT 对象删除与包删除）
可保持空白 `DELFLAG`。打开开关时清扫与清除也会尝试这样的行，但组织器接口仍拒绝删除（`TR 024`：行属于记录
变更的包），于是该行仍保留（SAP 留下时的状态：已标记或空白），答复会写明。
两条路径都不会删对象还在的行：清扫与清除都问对象自己的存储，对象还在时答复会写明。会删行的清扫还要一次二次确认，
`confirm` 重复 `namePattern`，不给就什么都不发。

每次检查都按这个顺序过两道闸门，任何一道都可以单独拒绝：

1. `capabilities`（开关是关的）
2. `mode`（该 mode 不允许这个 capability）

bridge 额外有自己的开关 `capabilities.bridge`，默认开启，且只接受显式的 `false` 表示关闭：另外两个
开关说的是客户端可以对自己的对象做什么，这个开关说的是“到底允不允许部署生成的 ABAP”。两者平时一起用，
但测量时会分开，例如先关掉 bridge 只测原生 ADT 覆盖面，再开回来测只能由 bridge 服务的那部分。
关闭时拒绝码是 `E_CAPABILITY_DISABLED`，`details.capability` 为 `bridge`。

拒绝是一个类型化错误，会点出系统和需要修改的键：
`E_CAPABILITY_DISABLED`、`E_MODE_FORBIDDEN`。

## 4. Capabilities

开关在工具的入口处检查，早于任何请求的发送。

| 开关           | 它启用的内容 |
| -------------- | --- |
| `read`         | 所有声明为只读的工具：搜索、对象元数据、源码、bundle、outline、元素信息、where-used、diff、navigate、format、补全、repository information system、inactive list、锁、dump、包树、API release 状态、cloud readiness，以及 intent 工具的读取侧。需要检查或停用的处理器同样需要它。 |
| `write`        | 所有变更：创建、写入、patch、删除、激活已保存的变更、`adt_any_object` set、edit review undo。读取请求不需要任何 capability。 |
| `activate`     | `adt_object_activate` |
| `data_preview` | `adt_data_preview`：按名称读取表或视图的最初若干行 |
| `sql`          | `adt_data_sql`：通过 freestyle 预览执行一条只读 `SELECT`。这是查看数据时做过滤、连接或聚合的唯一方式。默认开启；语句能说什么由下文的 `policy.sqlKeywords` 决定。 |

这五个开关决定客户端可以做什么。第 3 节的 bridge 开关与不可逆动作开关约束更窄的界面；比这些更细的能力
（写 SmartForm 布局 XML、发布 service binding）是*工具*。不想要某个工具的部署就不提供它（`exclude`）。
每个问题只有一个维度：`exclude` 决定本服务器能做什么，`capabilities` 决定这个*客户端*能做什么。

在 `policy` 下什么都没写的系统会得到 `read` 和 `sql`，其他什么都没有：
`write`、`activate` 和 `data_preview` 关闭，`writePackages` 为 `["$TMP", "Z*", "Y*"]`。
`sql` 之所以能默认开启，是因为开关本身并不允许语句写入：`sqlKeywords` 从空开始，所以界面存在并能回答每次读取，
而语句动词会在请求发送之前被拒绝。`data_preview` 与其他几项一起保持关闭，因为它读取业务数据，前面没有关键词列表把关，
所以一个被遗忘的 policy 块绝不能成为“可以看代码”与“可以看公司数字”之间的差别。

## 5. SQL

`policy.sqlKeywords` 是该系统上一条语句可以使用的 **DML/DDL** 关键词列表，大写。读取不是配置问题：
`SELECT`、`JOIN`、`UNION`、`WITH`、排序、聚合和分页始终允许，因为读取查询正是这个界面的用途。运维决定的是：
改变数据或 schema 的语句能否运行。

检查在已经剥离字面量和注释的语句上逐词进行，所以名为 `delete_flag` 的列是数据，而单独出现的 `DELETE` 会被拒绝，
答复会点出导致拒绝的那个词。

| 值       | 含义 |
| -------- | --- |
| 省略     | 什么都不允许，因此系统只读。这是每种 mode 下的默认值 |
| `[]`     | 相同，只是写得更明确 |
| `["*"]`  | 该 mode 的天花板：`dev` 上是全部 DML/DDL 关键词，`qas` 和 `prd` 上什么都没有 |
| 一个列表 | 恰好这些关键词，并按该 mode 的天花板校验 |

mode 不允许的关键词是配置错误，会在加载配置时被拒绝并点出该词：`prd` 系统上的 `["DELETE"]` 不可能生效，
假装它被接受比失败更糟。列表中的读取词同样会被拒绝，因为它的出现说明运维以为读取也要在这里管理。

`["*"]` 展开成的 mode 天花板，每个 mode 一行：

| Mode  | 天花板 |
| ----- | --- |
| `dev` | 全部 28 个关键词：`INSERT UPDATE DELETE MODIFY UPSERT MERGE INTO SET VALUES`、`CREATE DROP ALTER TRUNCATE RENAME`、`GRANT REVOKE`、`COMMIT ROLLBACK SAVEPOINT`、`CALL EXEC EXECUTE`、`LOCK UNLOCK FOR IMPORT EXPORT SUBMIT` |
| `qas` | 无：只读，且该 mode 在加载时拒绝任何语句动词 |
| `prd` | 无：只读，且 `sql` 根本不是 prd 的 capability |

省略该键与 `[]` 在每种 mode（包括 `dev`）下都不允许任何 DML/DDL 关键词：语句动词只有在配置列出它、
或用 `["*"]` 请求天花板时才会运行。因此一个开发客户端可以用一行完全打开，而更窄的配置只差一个被删掉的词。
`qas` 和 `prd` 即使文件这么写也无法列出动词：配置会在加载时被拒绝并点出该词，这是让一行配置无法被忽略的唯一办法。

该键管理的词汇，按组列出，随附的配置也是这么列的：

| 分组               | 关键词 |
| ------------------ | --- |
| 数据               | `INSERT UPDATE DELETE MODIFY UPSERT MERGE INTO SET VALUES` |
| Schema             | `CREATE DROP ALTER TRUNCATE RENAME` |
| 授权               | `GRANT REVOKE` |
| 事务               | `COMMIT ROLLBACK SAVEPOINT` |
| 调用               | `CALL EXEC EXECUTE` |
| 其余一切非读取动词 | `LOCK UNLOCK FOR IMPORT EXPORT SUBMIT` |

列表之上还有两条规则。语句必须只有一条，并且它必须以读取（`SELECT` 或 `WITH`）或该系统启用的动词开头：
以其他任何内容开头的语句都会被拒绝，即使它没有使用任何被禁止的词。**末尾**的 `;` 不算第二条语句：它在检查之前
被摘掉，同时摘掉的还有语句自带的 `INTO` 目标与 `UP TO n ROWS`，因为这些由预览自己补上，见
`CAPABILITY.md` 第 14 章。

策略决定可以尝试什么，release 决定它能回答什么。freestyle 预览只运行一条 `SELECT`，所以即使某行允许，
连接、`WITH` 子句或开头的注释也会被系统以 `400` 回答，语句动词同样得到 `400`。

| 语句                                                               | 答复 |
| ------------------------------------------------------------------ | --- |
| `SELECT mandt, mtext FROM t000 WHERE mandt = '100' ORDER BY mandt` | 行 |
| `select mandt from t000`（小写）                                   | 行 |
| `SELECT ';' AS x FROM t000`                                        | 行：字面量是数据，不是语法 |
| `SELECT … UNION ALL SELECT …`                                      | 行 |
| `SELECT a FROM t000 INNER JOIN t001 ON …`                          | `400`，引擎只接受一条 `SELECT` 语句 |
| `WITH x AS ( … ) SELECT …`                                         | `400`，引擎只接受一条普通 `SELECT` |
| `/* comment */ SELECT …` 或开头的 `-- comment`                     | `400`，引擎只接受一条普通 `SELECT` |
| `SELECT 1 AS x`（无 `FROM`）                                       | `500`，一次 ABAP short dump（`E_SAP_DUMP`） |

在 ABAP 7.50 上，freestyle 节点是 Web Dynpro 数据预览（异常命名空间
`http://www.sap.com/adt/wda/dataPreview`，类型 `ExceptionDataPreviewGeneral`），它只执行选择列表由字段名组成的
聚合语句，普通 `SELECT` 会得到名字错误。abap-atlas 不再为该后端改写语句（不加 `GROUP BY`、不展开 `*`）：
不带 `filter` 的 `adt_data_preview` 和裸 `adt_data_sql` SELECT 走 DDIC / CDS 实体路由读取行，只指向单个实体、
被 freestyle 拒绝的语句则改在 `POST /datapreview/ddic` 上以一条完整 `SELECT` 重试（`route: ddic-statement`）。该节点还把每一行嵌进最多 255 字符的 ABAP
文本字面量；超过的语句会被明确拒绝并报出长度（`E_SQL_UNSUPPORTED`），而不是发出去被截断。对该节点发
`GET` 会得到 `405`。

```jsonc
"policy": {
  // A dev system that may read anything and write nothing. This is the default.
  "sqlKeywords": []
}

"policy": {
  // The explicit way to open a dev system all the way up: every DML/DDL keyword.
  "sqlKeywords": ["*"]
}

"policy": {
  // One verb, one system: exactly what is listed may run.
  "sqlKeywords": ["MODIFY"]
}
```

## 6. 写入范围

这些键决定一次被允许的写入可以落在*哪里*，以及它可以*叫什么*。

| 键                         | 默认值                 | 含义 |
| -------------------------- | ---------------------- | --- |
| `writePackages`            | `["$TMP", "Z*", "Y*"]` | Shell 风格白名单。`$TMP`、`Z*` 和 `Y*` 覆盖临时对象与客户命名空间。读取从不受此列表限制。 |
| `writeObjects`             | `["Z*", "Y*"]`         | 创建、修改和删除只能指向什么**名字**，匹配方式同 `writePackages`。包列表回答对象住在哪里，这个键回答它叫什么——当一个工具修改的不是自己创建的对象（类方法、文本元素、增强）时，它知道名字却拿不到包。`["*"]` 完全放开该维度；空列表什么都不允许。带命名空间的对象（`/NS/CL_X`）不以 `Z` 开头，所以要写入命名空间的部署需在这里加上它的模式（如 `/NS/*`）。读取和激活从不受它限制；本服务器为自己的桥自行创建的 `$TMP` 对象按名字豁免。锁对象（`ENQU`）只在客户锁对象命名空间 `EY*`/`EZ*` 内豁免 `Z*`/`Y*` 模式：SAP 要求锁对象名以 `E` 开头，其它 `E*` 名（SAP 的命名空间，如 `EC*`）在发送前以 `E_OBJECT_FORBIDDEN` 拒绝。 |
| `allowedDestinations`      | `[]`                   | 本策略可以用于哪些系统，匹配方式同 `writePackages`。为空表示配置声明的每个系统。 |
| `allowedTransportRequests` | `["*"]`                | 写入可以记入的请求 id，匹配方式同 `writePackages`。当调用点名了一个请求时检查，所以本系统不可使用的请求会在保存之前被拒绝，而不是在保存时失败。默认是通配符，也就是官方 ADT MCP server 固定此维度所用的值（`ADTMCPServer.updateAllowlistConfig` 写入 `Set.of("*")`）；在这里收窄是更严格的扩展，官方客户端会忽略该设置。 |
| `allowedNamespaces`        | `["*"]`                | 对象名或带命名空间的包可以使用的命名空间（`/NS/`）。`*` 允许全部，精确值只允许那一个，模式只有包含 `/*` 时才生效。默认值与官方对应物同请求白名单；`[]` 也表示“任意”，所以已有配置不受影响。 |
| `blockedDataSources`       | `[]`                   | 读数据时针对数据源的 Shell 风格黑名单：预览的 `entity` 以及语句点名的表。匹配忽略大小写，所以调用方写 `kna1` 也会被 `KNA1` 拦住。命中后在拼装请求之前以 `E_POLICY` 拒绝，不发出任何请求，也不读取任何行。默认为空：配置里不写就不拦。 |
| `requireConfirm`           | `false`                | 为 true 时，破坏性调用必须在 `confirm` 里重复目标：对象删除、屏幕删除、方法删除与 logpoint 删除。缺少 `confirm` 会在发出任何请求之前以 `E_CONFIRMATION` 拒绝；`confirm` 写的是别的对象同样拒绝。默认关闭，所以从不传该参数的既有调用方不受影响。 |

## 7. 审计台账与备份

没有配置键可以关掉它：每个改变系统的工具调用都会追加一行。store 按系统一个目录，`store.root` 是它的根：

```text
<store.root>/<system>/
  journal.jsonl
  backups/
    20261209T221530123Z-CLAS-ZCL_X-7f3a.manifest.json
    20261209T221530123Z-CLAS-ZCL_X-7f3a.document.xml
    20261209T221530123Z-CLAS-ZCL_X-7f3a.main.abap
    20261209T221530123Z-CLAS-ZCL_X-7f3a.definitions.abap
```

`store.root` 是根目录，下面每个系统一个目录；不配置时用平台数据目录：Windows 为
`%LOCALAPPDATA%\abap-atlas\systems`，其他平台为 `~/.abap-atlas/systems`。开头的 `~` 会展开。台账是单个
追加文件；session 只是字段，不再有会话目录。

每一行是一次变更（读取不记录）；备份之后删除失败时以 `"outcome":"error"` 记录。

```json
{"time":"2026-12-09T14:30:00.123Z","session":"20261209T143000123Z-1a2b3c4d","requestId":"20261209T143000123Z-1a2b3c4d-1","system":"s4-dev","operator":"devuser","hostUser":"devuser","tool":"adt_object_write","outcome":"ok","code":null,"object":{"type":"CLAS","name":"ZCL_X"},"parameters":{"system":"s4-dev","type":"CLAS","name":"ZCL_X","source":{"omitted":true,"bytes":1234}},"durationMs":412}
```

`parameters` 是调用参数，其中源码正文、payload 与 token 替换为大小；调用同时给出 `type` 与 `name` 时
`object` 才会填写。`operator` 与 `hostUser` 是本地操作系统账号。`requestId` 标识一次变更调用（进程
session id 加逐调用计数器），答复可据此对上台账行；`code` 是被拒调用开头的错误码（调用成功时为
`null`）。

### 7.1 删除备份

在 `adt_object_delete` 发出删除请求之前，对象被复制到同一系统目录下的 `backups/`。目录是刻意铺平的：
一次备份是一组共享 `backupId` 前缀（`<UTC 时间>-<TYPE>-<NAME>-<4 位十六进制>`）的文件，直接写在
`backups/` 里，不建每次备份、会话或 include 的子目录。一个工作日的删除不会多出任何目录。

备份是对象文档加上该类型带的源文件：`main.abap`，类再加 `definitions.abap`、`implementations.abap`、
`macros.abap`、`testclasses.abap`、`localtypes.abap`。对象没有的文件记 `absent`；其他原因失败的读取记在
`failures` 下，状态变成 `partial`；两种情况下删除都照常继续：台账和备份都不允许把一次已完成的变更变成错误。
文本元素与 inactive 版本不复制。

manifest 最后写，带每个文件的 SHA-256；没有 manifest 的半套文件说明备份没写完。进程第一次写 store 时会
按文件名里的时间戳删除 90 天前的文件，只扫一层目录，不递归。

## 8. 凭据

配置里只写**类型**，从不写凭据：文件里出现凭据键就在加载时被拒绝，拒绝会指向登录表单。这是有意的：一份在机器之间复制的
文件，不该带上谁登录、条目在何处的线索。

| `auth.type` | 一次登录时问什么 | 存到哪 |
| --- | --- | --- |
| `basic`（默认） | SAP 用户名与密码 | 一人一客户端一条记录 |
| `oauth2` | OAuth 客户端 id 与 secret，以及 SAP 仍要登录的那个用户 | 同一条记录，两对都在里面 |
| `bearer` | 本服务器不问：调用方自己的令牌被透传（仅 HTTP 监听） | 不存 |

记录名是 `<SID>_<CLIENT>_<USER>`（例如 `S4D_100_DEVELOPER`），所以一条记录同时说明系统、客户端与人。同一客户端上的
两个用户是两条记录；换一个用户名再登录会**替换**这个系统原来那条，旧记录被删掉而不是留在没人会看的地方。
哪个名字属于哪个系统，记在写它的这台机器上，每个系统一个小文件：

```text
%LOCALAPPDATA%\abap-atlas\records\s4-dev      ~/.abap-atlas/records/s4-dev
S4D_100_DEVELOPER
```

记录本身存放在纯 Rust 加密文件存储中：Windows 为 `%LOCALAPPDATA%\abap-atlas\secrets`，
其他平台为 `~/.abap-atlas/secrets`（SHA-256 CTR + HMAC-SHA256 认证加密，Unix 下限制 `0600`
权限，不依赖操作系统密钥环）。什么都不会离开这台机器：表单只往
`127.0.0.1` 发，收到后写进存储就丢掉。

问一次就够了：

```bash
# 浏览器方式：服务器返回一次性地址，密码不经过对话
adt_auth_login { "system": "s4-dev" }

# 表单问用户名与密码；oauth2 系统还会问客户端 id 与 secret
```

**检查发生在调用之前。** 任何访问系统的工具都先问存储里有没有一条可用的记录，确认之后才发请求：否则第一次登录之前的调用
只会白跑一次、拿到 `401`，再让下一次调用在它背后弹出第二个表单。没有记录时，这次调用只弹出**一个**表单并等它（表单开多久就
等多久，默认五分钟），所以最后给出的就是原本要的那次调用的结果；这期间到达的其他调用复用同一个表单，不会再开一个新标签页。
页面会记下用户做了什么，等待中的调用据此作答：提交成功就直接执行这次调用；按 **Cancel** 立即结束，答 `E_AUTH ... cancelled,
so nothing was sent`；存储拒绝写入时把存储自己的话转达出来；表单到点没人动则答“表单关了但没有登录”。页面根本没能打开时
（主机没有浏览器，或直接启动二进制），调用会立刻把地址答回来，而不是在一个没人看见的表单后面卡住。记录名以
`<SID>_<CLIENT>_<USERNAME>` 的形式显示在页面和每条消息里。`adt_auth_login` 仍然是显式要表单的入口，它本身永远不被这道
检查拦住；不访问系统的工具（`adt_system_list`、`adt_system_info`、`adt_http_log`、`adt_manage`、`adt_navigate`、
`adt_catalog_search`）也不被拦。

容器、CI 作业没有浏览器，所以同一条记录也能从终端写。`set` 只读 stdin，遇到终端会拒绝；`check` 只报告条目能否
解析、哪个存储答的，不打印内容：

```bash
printf '%s' 'the-secret' | abap-atlas secret set s4-dev DEVELOPER
printf '%s' 'client-secret' | abap-atlas secret set s4-cloud sb-abap-atlas --client
abap-atlas secret check s4-dev
abap-atlas secret list
abap-atlas secret delete s4-dev
```

SAP 不再接受某条记录时，答案就是带 `E_AUTH` 的 `401`，并且记录在那一刻被**删掉**：下一次调用会重新问凭据，
而不是一直以同样的方式失败。`403` 会保留记录：SAP 已经把人认出来了，只是不允许这个操作，这不是扔掉密码的理由。

`server.auth.apiKey` 是另一回事，仍然是引用：它是本服务器自己的入站密钥，不是 SAP 账号，进程启动时就要读到它。

| 形式 | 解析为 |
| --- | --- |
| `env:NAME` | 环境变量 `NAME` |
| `file:/abs/path` | 该文件的第一行 |

存在三种认证形式：

| `auth.type` | 何时使用 | 说明 |
| --- | --- | --- |
| `basic` | 使用技术用户的本地客户端 | 经典场景 |
| `oauth2` | SAP 系统信任某个授权服务器（XSUAA、IAS、Entra、Keycloak） | client-credentials 授权：令牌认的是**应用**，cloud 系统接受它作为这次调用的凭据。`onprem` 系统上 SAP 仍要登录一个人，所以这种组合在加载时就被拒绝，并写出这句话 |
| `bearer` | 已有别的东西决定了用户 | 令牌原样使用，所以签发者是谁，SAP 看到的用户就是谁。只有 HTTP 监听才有可透传的入站令牌 |

```jsonc
"auth": {
  "type": "oauth2",
  "tokenUrl": "https://example.authentication.eu10.hana.ondemand.com/oauth/token",
  "scope": "abap.atlas"
}
```

授权服务器拒绝的授权会以 `E_AUTH` 浮现，并带上端点自己的消息。

## 9. `server`

| 键                      | 默认值       | 含义 |
| ----------------------- | ------------ | --- |
| `name`                  | `abap-atlas` | `serverInfo` 中报告的名称 |
| `logLevel`              | `info`       | `debug`、`info`、`warn`、`error` |
| `transport`             | `stdio`      | `stdio` 或 `http`。`--http` / `--stdio` 标志会覆盖它 |
| `host`                  | `127.0.0.1`  | HTTP 模式下的监听地址 |
| `port`                  | `3000`       | HTTP 模式下的监听端口 |
| `auth.mode`             | `none`       | `none`、`apiKey` 或 `jwt`：调用者如何证明自己是谁 |
| `auth.apiKey`           | -            | `apiKey`：共享机密，以引用形式提供 |
| `auth.jwksUrl`          | -            | `jwt`：签发者的 JWKS URI |
| `auth.issuer`           | -            | `jwt`：期望的 `iss` |
| `auth.audience`         | -            | `jwt`：期望的 `aud` |
| `auth.requiredScopes`   | `[]`         | `jwt`：令牌必须携带的 scope |
| `forwardBearer`         | `false`      | 用调用者的令牌作为 SAP 凭据。只在 HTTP 监听器上有意义：stdio 调用没有入站令牌，`adt_system_list` 会把它报成 `forwardBearer: false` 并附 `forwardBearerNote` 说明原因 |
| `cors.allowedOrigins`   | `[]`         | 允许调用该端点的浏览器来源。为空表示完全不发 CORS 头 |
| `cors.allowCredentials` | `false`      | 发送 `Access-Control-Allow-Credentials`；与 `"*"` 一起会被拒绝 |
| `cors.maxAgeSeconds`    | `600`        | 预检答复的 `Access-Control-Max-Age` |
| `output.format`         | `json`       | 所有工具的摘要格式：`json` 或 `md` 紧凑文本。工具不接受 `format` 参数，一个部署只有一种形状 |
| `output.maxBytes`       | `96000`      | 单条工具答复的字节预算（1000-2000000）；超限时带 `truncated` 与 `nextAction` 指引缩小查询 |

stdio 不需要以上任何一项：操作系统已经决定了谁在运行进程，也没有监听器供别人访问。HTTP 模式是为共享实例准备的，
而共享实例持有 SAP 凭据，所以它需要入站检查：

| `auth.mode` | 调用者发送                                          | 如何校验 |
| ----------- | --------------------------------------------------- | --- |
| `none`      | 什么都不发                                          | 完全不校验。只适用于你自己机器上的 loopback 监听器 |
| `apiKey`    | `Authorization: Bearer <key>` 或 `x-api-key: <key>` | 与配置的机密做常量时间比较 |
| `jwt`       | `Authorization: Bearer <RS256 JWT>`                 | 用签发者的 JWKS 校验签名，外加 `exp`、`iss`、`aud` 和必需的 scope。JWKS 会被缓存，并在令牌点出一个未知 `kid` 时重新拉取一次，这正是密钥轮换的样子 |

使用 `forwardBearer: true` 时，调用者的令牌被交给 SAP，所以每次调用都以该用户的 SAP 授权运行，而不是一个共享技术用户。
令牌来自 `auth.mode: jwt`（或 `none` 的 loopback 监听器上调用方自带的 bearer）；`apiKey` 调用方用共享机密认证，
没有令牌可转发。
这就是“一个什么都能干的共享 agent 账号”与“每个人都只看到自己 SAP 用户能看到的东西”之间的差别。
转发的令牌有自己的 `Atlas`，因为 cookie、CSRF 令牌和锁都属于某一个身份。按令牌缓存的 native 进程是有界的：
最多保留 16 个空闲实例，令牌刷新后新增条目时最旧的空闲实例会被退休；有请求在途的实例不会被退休。

转发只在 HTTP 监听器上发生：stdio 调用的身份由操作系统在启动进程时决定，调用本身不带令牌。
所以在 stdio 部署里设了这个开关不会报错、也不会生效，`adt_system_list` 的 `server` 段会给出
`forwardBearer: false`、`forwardBearerConfigured: true` 与一句 `forwardBearerNote`，而不是把配置里的值当成事实。

```jsonc
"server": {
  "transport": "http",
  "host": "0.0.0.0",
  "port": 3000,
  "auth": {
    "mode": "jwt",
    "jwksUrl": "https://example.authentication.eu10.hana.ondemand.com/token_keys",
    "issuer": "https://example.authentication.eu10.hana.ondemand.com/oauth/token",
    "audience": "abap-atlas",
    "requiredScopes": ["atlas.read"]
  },
  "forwardBearer": true
}
```

`GET /health` 无需认证即可回答 `{"ok":true,...}`，所以负载均衡器可以探测监听器。
`GET /.well-known/oauth-protected-resource` 为监听器提供 RFC 9728 元数据；401 响应带
`WWW-Authenticate: Bearer realm="abap-atlas", resource_metadata="<origin>/.well-known/oauth-protected-resource"`。
`apiKey` 不是 OAuth 流程：客户端必须显式发送 `Authorization: Bearer` 或 `x-api-key` 头。每条其他请求都经过 MCP 处理器。

服务器面向 MCP 协议 **2025-06-18**（并回退支持 2025-03-26 与 2024-11-05）。后续协议版本的按请求 `_meta`、
`resultType`、`ttlMs` 与 `cacheScope` 尚未实现，三个 list 能力都声明 `listChanged: false`。

MCP 日志通知（`notifications/message`）在 stdio 会话上投递。HTTP 监听器通过无状态传输服务每个请求，
所以警告与错误行同时写到 stderr，信息行不会以流的方式发给 HTTP 客户端。

`output.format` 决定应答文本的呈现方式；没有任何工具接受 `format` 参数：调用方传了也会被忽略。
每个应答都携带 `structuredContent`，它是符合工具 `outputSchema` 的 JSON 对象，因为严格校验的 MCP
宿主会拒绝缺少它的结果。concise 应答在 `content[].text` 给精简自包含摘要，`structuredContent` 放
完整 JSON 文档（预算为 `output.maxBytes` 的一半）。读工具还接受
`responseFormat: "concise" | "detailed"`（默认 `concise`）；`detailed` 与写工具的默认行为都会把完整
文档同时放进 `content[].text`。`output.maxBytes` 设定单条答复预算（默认 96000），超限时带
`truncated: true` 与指向缩小查询参数的 `nextAction`。`isError` 应答也在 `structuredContent` 中
携带同一错误信封。

```jsonc
"server": {
  "output": { "format": "json", "maxBytes": 96000 }
}
```

每个答复都带有 MCP 端点需要、而网关常常忘记的加固头：
`x-content-type-options: nosniff`、`x-frame-options: DENY`、带
`frame-ancestors 'none'` 的 `content-security-policy`、`referrer-policy: no-referrer`、
`cache-control: no-store` 和
`cross-origin-resource-policy: same-origin`。`no-store` 在工具答复上同样强制执行：
传输层把自己的答复标为 `no-cache, no-transform`，两者合并成
`no-store, no-cache, no-transform`，这样两个承诺都不会丢。当浏览器通过 TLS 到达服务器（直接到达，或经过声明
`x-forwarded-proto: https` 的代理）时会加上 `strict-transport-security`；浏览器在纯 HTTP 上会忽略 HSTS，
所以在那里发送它没有任何收益。

有三个请求在到达工具之前就会被拒绝：

- **来自不允许来源的浏览器请求。** 浏览器在跨源 `POST` 上都会发送 `Origin`，
  而即使 CORS 阻止该页面读取答复，工具调用仍然会改变 SAP 系统。没有 `cors.allowedOrigins` 时，
  任何 `Origin` 都被拒绝（403）；有允许列表时，只有被点名的来源通过。不带 `Origin` 的请求是非浏览器客户端，
  不受影响，而不透明的 `Origin: null`（沙箱 iframe、本地文件页）始终被拒绝。
- **`auth.mode` 为 `none` 时的重绑定主机。** 该模式承诺的是 loopback 监听器，而绑定到
  `127.0.0.1` 并不能把 `evil.example` 上的页面挡在外面：该页面把自己的名字解析到
  `127.0.0.1`，请求就带着 `Host: evil.example` 通过 loopback 到达。此时 `Host` 头必须写
  `localhost` 或某个 loopback 地址，否则答复是 400。已认证的部署豁免，因为它完全可以合法地位于任意主机名之后的网关后面。
- **大于 16 MB 的请求体。** 限制先从 `Content-Length` 检查，再在读取过程中复查（头部可能不实或缺失）；
  超限请求直接回答 413，不会交给 MCP 处理层。该检查发生在入站认证之前，所以未认证的调用方无法消耗进程内存。

在点名某个来源之前，CORS 是**关闭**的，因为该端点使用 SAP 凭据作答，开放策略会让用户浏览器里的任何页面都能调用它：

```jsonc
"server": {
  "transport": "http",
  "cors": { "allowedOrigins": ["https://app.example.com"], "allowCredentials": false }
}
```

来自被点名来源的预检会以 204 回答，并带上 `Access-Control-Allow-Origin`、方法
（`GET, POST, DELETE, OPTIONS`）、它请求的头以及 `Access-Control-Max-Age`；其他任何来源都得到 403 且没有
CORS 头。任何内容取决于来源的答复（包括拒绝）都会带上 `vary: origin`，所以共享缓存无法把一个来源的决定交给另一个来源。
`"*"` 与 `allowCredentials: true` 一起会在加载配置时被拒绝；除此之外 `"*"` 就是有意关闭来源闸门。

## 10. 排除工具

`exclude` 从部署中移除一个工具：命中项不会被注册，因此不会出现在
`tools/list` 中，也无法被调用（直接调用与经 `adt_invoke` 调用都拒绝）。这里是决定服务器到底提供什么的唯一地方。

```jsonc
"exclude": ["adt_smartform", "adt_screen"]
```

系统内部的 `include` / `exclude` 按客户端做同样的事，并在调用时检查。

### 10.1 `server.denyActions`

`exclude` 决定本部署提供什么；`server.denyActions` 决定*调用方*可以调用什么。被拒的动作会从 `tools/list` 的 `action.enum` 中删去，所有动作都被拒的工具不再列出：还写着该动作的清单会把调用方送进一个它本可以从 schema 读到的拒绝。一个条目要么写整个工具名，要么写 `工具.动作`：

```jsonc
"server": { "denyActions": ["adt_object_delete", "adt_transport.release"] }
```

命中后以 `E_POLICY` 拒绝，并把命中的条目原样回报给调用方，不发出任何请求。比较忽略大小写，`tool.action` 条目不会拦该工具的其他动作。该列表默认为空；拒绝发生在参数读取之后，因为 `tool.action` 条目点名的正是调用要执行的动作。

## 11. `http`

| 键                            | 默认值   | 含义 |
| ----------------------------- | -------- | --- |
| `requestTimeoutMs`            | 45000    | 普通 ADT 请求 |
| `longTimeoutMs`               | 300000   | 激活、ATC 运行、生成的报表 |
| `connectTimeoutMs`            | 10000    | TCP 连接 |
| `retries`                     | 2        | 仅对幂等读取的重试（超时不重试） |
| `maxConcurrency`              | 6        | 每个系统的在途请求数；`rateLimit.maxConcurrency` 会覆盖它 |
| `rateLimit.requestsPerSecond` | 0        | 每个系统每秒的出站请求数；`0` 表示不限速 |
| `rateLimit.burst`             | 同该速率 | 在限速生效之前可以连续发出的请求数 |
| `traceSize`                   | 5000     | 为 `adt_http_log` 保留的 HTTP 交换数 |

每条 `traceSize` 记录保存方法、路径与查询、状态、耗时、两个媒体类型，以及请求体和响应体的预览。它**不保存任何头**，
所以 `Authorization`、`Cookie`、
`x-csrf-token` 和 `sap-passport` 永远不会进入日志。查询字符串和两个预览都会经过基于名称的脱敏：
`authorization`、`proxy-authorization`、`x-api-key`、
`apikey`、`cookie`、`set-cookie`、`x-csrf-token`、`sap-passport`、`password`、`passwd`、`pwd`、
`client_secret`、`access_token`、`refresh_token` 和 `id_token` 的值，无论出现在哪里（头行、JSON 成员、
`name=value` 对、XML 元素）都会被替换，`SAP_SESSIONID*`、
`MYSAPSSO2` 和 `sap-contextid` 同样如此。一条交换记录不保留任何其他可能藏匿凭据的字段，同一请求的
`debug` 日志行也以同样方式脱敏。

长超时用于那些不是单次读取的调用：激活要等待生成的对象，ATC 运行要等待它的 worklist，生成的报表要等待报表本身。
超时是失败而不是重试：`E_TIMEOUT` 说明请求在预算内没有答复，重发一个可能还在系统里跑的长请求只会把等待翻倍。

数据预览有自己的预算，即 `preview.timeoutMs`（默认 120 s），不走长超时。

**每次工具调用的上限**由环境变量 `ABAP_ATLAS_TOOL_TIMEOUT_MS` 控制，默认 360000（6 分钟），`0` 表示关闭。
一个处理函数可能发好几个请求，每个都有自己的预算，所以单靠每请求预算给不出上限。到了上限，答复就是
`E_TIMEOUT`，并写明**请求可能仍在系统里运行**：写操作要读回确认，读操作要收窄（更小的 `maxResults`、加 `filter`、少给对象），
或调大这个变量。负数或非数字值回落到默认值。

`maxConcurrency` 和 `rateLimit` 保护两件不同的事。并发防止一个服务器占用的工作进程超过它所通信的客户端能腾出的数量。
速率防止一个遍历成千上万对象的循环连续不断地跑：ABAP 前面的网关在系统真正繁忙之前很久就会回答 `429`，
而令牌桶正是把这种情况变成排队、而不是一连串失败的东西。两者都在 HTTP 层内部强制执行，所以每个请求都被限速，
包括单个工具在循环中发出的请求。

```jsonc
"http": { "rateLimit": { "requestsPerSecond": 10, "burst": 20 } }
```

系统可以在自己的 endpoint 下覆盖任一值，这就是配额紧张的一套 landscape 与另一套没有配额的 landscape 共用一个配置文件的方式：

```jsonc
{ "id": "qas", "endpoint": { "url": "https://qas.example.com:44300", "limits": { "requestsPerSecond": 2 } } }
```

两者位于不同的作用域，当有不止一个调用者接入时，这个差别很重要。
并发槽位属于持有它的连接（`fork()` 会给第二条通道它自己的槽位），而速率是对*landscape*的承诺：
一个转发的 bearer 是另一个 SAP 身份，有自己的 cookie、CSRF 令牌和锁，但它仍然与同一个系统通信，所以两者
对**每个系统一个**桶限速。如果桶是按连接的，那么 `requestsPerSecond: 2` 加五个调用者，每秒就会发出 10 个请求。

`429` 被当作证据，而不只是一个错误：桶被排空，该系统的每个会话都按答复给出的
`Retry-After` 暂停（最多 30 s；更晚、更短的头绝不会缩短已经生效的暂停）。幂等读取随后在这次等待之后重放一次，
而写入会被报告为 `E_RATE_LIMITED`，不重放，因为网关可能已经执行了它。两个值都在加载时校验：
一个不是 0 或更大数字的速率会让服务器带着键名停下来，而不是基于 `NaN` 给请求限速。

## 12. `cache`

| 键               | 默认值 | 含义 |
| ---------------- | ------ | --- |
| `discoveryTtlMs` | 600000 | `/sap/bc/adt/discovery` 得到的 capability 映射被复用多久 |
| `metadataTtlMs`  | 60000  | 被接受并由 `adt_system_info` 报告；本构建尚未实现对象元数据缓存 |
| `sourceTtlMs`    | 15000  | 被接受并由 `adt_system_info` 报告；本构建尚未实现条件源码读取 |

本构建只缓存 discovery 映射（`discoveryTtlMs`）。对象元数据与源码读取每次都发给系统；`metadataTtlMs` 与
`sourceTtlMs` 为配置兼容而被接受并显示在 `adt_system_info` 中，但在这里不会启用缓存。

## 13. `bridge`

bridge 为某个 release 上 ADT 不提供的界面提供服务（屏幕、SmartForm、文本池、
应用程序日志消息、collection 缺失时的 DDIC 维护），方式是每个区域一个 remote-enabled 函数模块，
位于 `$TMP` 函数组 `ZBC_ATLAS_BRIDGE` 中，经 `/sap/bc/soap/rfc` 调用（见
[架构第 4 节](ARCHITECTURE.zh-CN.md#4-bridge)）。

它没有可配置项。函数组、它的 top include 和其中的模块名都由服务端给定，每次调用也不创建那种形状的
对象，所以既没有要清理的，也没有要调大小的。

## 14. 配置示例

### 14.1 一个开发系统，可写，仅限临时对象

```jsonc
{
  "startSystems": ["s4-dev"],
  "systems": [{
    "id": "s4-dev",
    "mode": "dev",
    "endpoint": { "url": "https://s4-dev.example.com:44300", "client": "100", "language": "EN", "systemType": "onprem" },
    "auth": { "type": "basic" },
    "policy": { "capabilities": { "write": true, "activate": true, "sql": true } }
  }],
  "policy": { "writePackages": ["$TMP", "Z*", "Y*"], "writeObjects": ["Z*", "Y*"] }
}
```

### 14.2 并排的一套 landscape

```jsonc
{
  "systems": [
    { "id": "s4-dev", "mode": "dev", "endpoint": { "url": "https://s4-dev.example.com:44300", "client": "100", "language": "EN", "systemType": "onprem" }, "auth": { "type": "basic" }, "policy": { "capabilities": { "write": true, "activate": true } } },
    { "id": "s4-qas", "mode": "qas", "endpoint": { "url": "https://s4-qas.example.com:44300", "client": "100", "language": "EN", "systemType": "onprem" }, "auth": { "type": "basic" }, "policy": { "capabilities": { "activate": true, "sql": true } } },
    { "id": "ecc-prd", "mode": "prd", "endpoint": { "url": "https://ecc-prd.example.com:44300", "client": "200", "language": "EN", "systemType": "onprem" }, "auth": { "type": "basic" } }
  ],
  "policy": { "capabilities": { "read": true, "data_preview": true }, "writePackages": ["$TMP", "Z*", "Y*"] }
}
```

`ecc-prd` 没有 policy 块。`mode: "prd"` 已经把它限制为 `read` 和 `data_preview`，
没有任何配置键能放宽这一点。

### 14.3 一个刻意钝化的 agent

```jsonc
"policy": {
  "capabilities": { "write": false }
}
```

## 15. 故障排查

| 现象                      | 原因 |
| ------------------------- | --- |
| `E_CAPABILITY_DISABLED`   | 开关是关的 |
| `E_MODE_FORBIDDEN`        | 该 capability 不在 mode 白名单里；请以 `dev` 系统为目标 |
| `E_PACKAGE_FORBIDDEN`     | 目标包在 `writePackages` 之外 |
| `E_OBJECT_FORBIDDEN`      | 对象的**名字**在 `writeObjects` 之外：标准对象不能在这里创建、修改或删除。锁对象（`ENQU`）必须位于客户命名空间 `EY*`/`EZ*`；其它 `E*` 名在发送到这里之前拒绝 |
| `E_DESTINATION_FORBIDDEN` | 该系统在 `allowedDestinations` 之外 |
| `E_TRANSPORT_FORBIDDEN`   | 点名的请求在 `allowedTransportRequests` 之外 |
| `E_TRANSPORT_ORPHAN`      | 对象在 `TLOCK` 里被一个**已不存在**的请求锁着（`TK 117`）：换哪个请求号都没用，得在系统里删掉那条锁记录（SE16 表 `TLOCK`，SAP 注释 999668）。函数模块继承所属函数组的锁，所以在该函数组下建/改任何对象都会这样被拒 |
| `E_NAMESPACE_FORBIDDEN`   | 对象或包的命名空间在 `allowedNamespaces` 之外 |
| `E_NOT_ADVERTISED`        | 该路径不在本系统的 discovery 文档里，或者该 release 缺少这项能力或模板；不发出任何请求。拼写有误、系统选错、release 或可选组件没有该能力都答此码，`details.reason` 可能说明是哪一种：`collection-missing`、`index-inactive`（`sapCode` 会点出它，例如 `SRIS_SEARCH 006`）、`index-refused`、`service-inactive`、`name-contract-missing` |
| `E_CAPABILITY_MISSING`    | 宿主错误联合里保留的历史码；缺少能力或模板时不再产出。该 release 缺少对应能力时答 `E_NOT_ADVERTISED` |
| `E_LOCKED`                | 另一个会话持有该对象的锁，答复点名持有者。`adt_lock action=probe` 再问一次，`action=gc_run` 释放本进程持有的锁 |
| `E_TRANSPORT_REQUIRED`    | 该包记录变更，但没有给请求号；答复会列出该包可用的请求 |
| `E_TRANSPORT_LOCKED`      | 该对象已被某个打开的请求记录，组织器只接受那一个请求；答复点名它 |
| `E_TRANSPORT_CONSENT`     | 目标请求属于其他用户；先征得属主同意并传 `confirmForeignRequest: true`，或换用自己的请求 |
| `E_VERIFY_MISMATCH`       | 回读结果与写入内容不一致，因此没有任何东西被报告为完成 |
| `E_ACTIVATION_FAILED`     | 对象带错误留在未激活清单里；答复列出激活器报告的错误 |
| `E_SESSION_EXPIRED`       | 连续三次 `401` 封锁了该系统；执行 `adt_session_reset` |
| `E_NETWORK`               | 连接失败或中断；读可以重试，写永不重放 |
| `E_SAP_DUMP`              | 请求到达了系统，ABAP 在其内部失败；请读取错误携带的 dump id |
| `E_ARGUMENTS`             | 是参数不对，不是系统不对；`details.expected` 点名参数、它声明的 `type`，以及（不长时）它接受的值 |
| `E_CONFIRMATION`          | 打开了 `policy.requireConfirm`，而 `confirm` 没有重复对象名 |
| `E_NOT_FOUND`             | 系统里没有这个名字 |
| `E_POLICY`                | 没有专属码的策略拒绝，例如白名单或本地安全规则 |
| `E_REMOTE`                | release 给出的其他任何状态；`message` 里是它自己的句子 |
| `E_PAYLOAD`               | release 答了一份本构建读不懂的文档 |
| `E_BRIDGE`                | in-system bridge 失败，或本次部署根本没有 bridge；消息会说明是哪一种 |
| `E_ACTIVATION`            | 写成功了而激活没有 |
| `E_AUTH`                  | 登录或授权拒绝了这次调用 |
| `E_TOOL_ERROR`            | 生产者没有写码的拒绝：本构建尚未打码的处理器 |
| `E_INTERNAL`              | 一个普通错误逃出了工具边界：这是本服务器的缺陷，不是 SAP 的答复。重试一次并报告工具名 |

每个拒绝都会说明是哪一层产生的。当策略闸门拦下它时，`message` 以
`abap-atlas refused the statement before sending it` 开头；当系统作答时，以
`the ABAP data preview service refused the statement (HTTP 400)` 开头。参数不合法时答
`E_INVALID_ARGUMENT` 并点名字段。上表覆盖需要改配置或改状态的那些拒绝；工具答案能带的码在检查点
写好，完整清单见[架构第 7.6 节](ARCHITECTURE.zh-CN.md#76-错误)；宿主自己产生的码仍声明在
`src/kernel/errors.ts`。`details.gate` 为不想去读文字描述的调用者携带同一事实：

| `details.gate`                 | 谁拒绝了                 | 含义 |
| ------------------------------ | ------------------------ | --- |
| `abap-atlas:sql`               | 本服务器，在任何请求之前 | `details.rule` 指出规则：`empty`、`single-statement`、`sqlKeywords`、`statement-shape`、`order-desc`、`preview-write`、`entity-name` |
| `abap-backend:datapreview`     | SAP release              | 策略允许了它；该 release 的预览拒绝了这条语句（freestyle 路由只执行该版本支持的形式） |
| `policy.capabilities` / `mode` | 本服务器                 | capability 开关或系统 mode 不包含该 capability |

对以上每一项，都请先运行 `abap-atlas doctor`。它会打印有效策略，
缺少的 capability 在你去代码里翻找之前就能在那里看到。
