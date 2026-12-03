[English](DIAGRAMS.md) · **简体中文**

# 图

[架构](ARCHITECTURE.zh-CN.md)用文字陈述的结构与流程，在这里各画一次。每张图注明它画的是哪一节，那一节
仍是记录：图与所在节不一致，是图的缺陷。Mermaid 在 GitHub、VS Code 与编辑器预览中直接渲染。

| 节 | 图 | 出自 |
| --- | --- | --- |
| 1 | 分层与 import 方向 | `ARCHITECTURE.zh-CN.md` 第 1 节 |
| 2 | 一次写入，从闸门到回读 | `ARCHITECTURE.zh-CN.md` 第 2 节与 7.1 |
| 3 | 激活，与未激活清单对账 | `ARCHITECTURE.zh-CN.md` 第 2 节，规则 2 与 3 |
| 4 | 路由：ADT 优先，bridge 最后 | `ARCHITECTURE.zh-CN.md` 第 3 节 |
| 5 | bridge 的安装与修复 | `ARCHITECTURE.zh-CN.md` 第 4.1 与 4.4 节 |
| 6 | 一次 bridge 调用在线上是什么样 | `ARCHITECTURE.zh-CN.md` 第 4.2 节 |
| 7 | 策略逐层判定 | `ARCHITECTURE.zh-CN.md` 第 9 节 |
| 8 | 会话、令牌与重试 | `ARCHITECTURE.zh-CN.md` 第 7.2 节 |
| 9 | 草稿、它的 tag 与激活 | `ARCHITECTURE.zh-CN.md` 第 7.3 节 |
| 10 | 传输请求的绑定 | `ARCHITECTURE.zh-CN.md` 第 7.4 节 |
| 11 | 证明一次删除 | `ARCHITECTURE.zh-CN.md` 第 7.8 节 |
| 12 | 一次写落在哪个请求里 | `ARCHITECTURE.zh-CN.md` 第 7.4 节 |
| 13 | 对象身上的锁 | `ARCHITECTURE.zh-CN.md` 第 7.5 节 |
| 14 | 二进制个人试用版：只跑 defaultSystem | `RELEASE-PROFILE.zh-CN.md` 第 1 与 3 节 |

## 1. 分层与 import 方向

五层，一个方向：`mcp` 调用 `features`，`features` 调用 `sap`，`sap` 调用 `kernel`。`features` 与
`sap` 也可以用 `core`、`domain` 与 `kernel`；反向的 import 不存在。`npm run arch:gate` 在静态导入图上
断言这一点。

```mermaid
flowchart TB
  MCP["mcp<br/>服务装配、catalogue、<br/>调用闸门、资源、prompt"]
  FEAT["features/domain/<br/>每个能力章节一个目录：<br/>资源与它的工具注册"]
  SAP["sap/<br/>会话、discovery、uri、xml、<br/>拒绝、soap、passport"]
  CORE["core/<br/>配置、策略、锁、工作区、<br/>能力开关、入站 HTTP"]
  DOM["domain/<br/>回读、绑定、供给、<br/>台账、备份"]
  KERN["kernel/<br/>错误、文本、html、<br/>日志、版本、限流"]

  MCP --> FEAT
  FEAT --> SAP
  SAP --> KERN
  FEAT --> CORE
  FEAT --> DOM
  SAP --> CORE
  SAP --> DOM
  CORE --> KERN
  DOM --> KERN

  classDef surface fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef feature fill:#eef7ee,stroke:#3c7a3c,stroke-width:1.5px,color:#16351a
  classDef wire fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef state fill:#f6f1fb,stroke:#6a4c93,stroke-width:1.5px,color:#2c1c44
  classDef base fill:#f2f2f2,stroke:#5f5f5f,stroke-width:1.5px,color:#1f1f1f

  class MCP surface
  class FEAT feature
  class SAP wire
  class CORE,DOM state
  class KERN base
```

## 2. 一次写入，从闸门到回读

写入先持有 SAP 锁；handle 只来自 LOCK 应答，并立即持久化。随后回读写入的版本，按归一化哈希比较。
差异是失败，从不是警告。

```mermaid
sequenceDiagram
  autonumber
  actor A as Agent
  participant G as 调用闸门
  participant O as 对象视图
  participant S as SAP 系统

  A->>G: adt_object_write
  G->>G: capability、mode、package、对象名
  alt 任一层拒绝
    G-->>A: 拒绝码，一个请求都不发
  else 每一层都放行
    G->>O: 写入请求
    O->>S: LOCK object
    S-->>O: 锁 handle
    O->>O: 立即持久化 handle
    O->>S: PUT source
    S-->>O: 应答
    O->>S: GET 写入后的版本
    S-->>O: 源码
    O->>O: 比较归一化哈希
    alt 哈希不同
      O-->>A: 失败，绝不是完成
    else 哈希相同
      O-->>A: 已写入，附上系统此刻持有的 tag
    end
  end
```

## 3. 激活，与未激活清单对账

激活返回 `2xx` 不代表已激活。要重新读取未激活清单，只有清单里没有该对象才算数。

```mermaid
flowchart TD
  A["adt_object_activate<br/>一个或多个对象"] --> B["一次激活请求"]
  B --> C{"系统回 2xx？"}
  C -->|"否"| R["系统的应答，<br/>按原样报告"]
  C -->|"是"| D["重新读取 adt_inactive_list"]
  D --> E{"清单里已没有<br/>该对象？"}
  E -->|"否"| F["未激活，是失败"]
  E -->|"是"| G(["已激活"])

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class A,B,D step
  class C,E ask
  class R,F stop
  class G ok
```

## 4. 路由：ADT 优先，bridge 最后

bridge 是回退，从不是首选。协议允许时 ADT 自身重试；只有当 ADT 说端点不存在时，才由 bridge 作答。
校验错误、权限应答或写入时的 `404` 是系统对这次请求的判定。

```mermaid
flowchart TD
  OP["操作"] --> P{"该版本公布了<br/>对应 collection？"}
  P -->|"否"| BR["经 SOAP-RFC 调用 bridge"]
  P -->|"是"| ADT["ADT 请求"]
  ADT --> RT{"协议允许重试？"}
  RT -->|"过期锁、投递类、<br/>失效的锁 handle"| ADT
  RT -->|"否"| ANS{"应答"}
  ANS -->|"2xx"| DONE(["完成"])
  ANS -->|"405、501、uriMappingError、<br/>ExceptionActionNotSupported"| BR
  ANS -->|"校验错误、权限、<br/>写入时的 404"| V["系统的判定，<br/>按原样报告"]
  BR --> BOK(["完成，或 E_SAP<br/>并指向 ST22"])

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef fallback fill:#f6f1fb,stroke:#6a4c93,stroke-width:1.5px,color:#2c1c44
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class OP,ADT step
  class P,RT,ANS ask
  class BR,BOK fallback
  class V stop
  class DONE ok
```

## 5. bridge 的安装与修复

只为操作需要的区域部署，而且只在首次使用时部署。SOAP fault 与版本不匹配走同一条修复路径；修复后
再出 fault 就是 `E_SAP`，附上 fault 文本。

```mermaid
sequenceDiagram
  autonumber
  participant C as 客户端
  participant E as SOAP-RFC 端点
  participant G as ZBC_ATLAS_BRIDGE

  C->>E: VERSION，或直接是操作本身
  alt 没有模块，或 RFC 未启用
    E-->>C: SOAP fault
  else 模块作答
    E->>G: 按 IV_OPERATION 分派
    G-->>E: ev_status、ev_result、ev_version
    E-->>C: 应答
  end
  opt 来了 fault，或 ev_version 不一致
    C->>C: 确保函数组、写顶层 include、<br/>创建或覆盖模块、设置 RFC 标志
    C->>C: 在同一次请求中激活<br/>函数组、include 与模块
    C->>E: 重试一次
    alt fault 再次出现
      E-->>C: E_SAP，附 fault 文本与 ST22 指引
    end
  end
```

## 6. 一次 bridge 调用在线上是什么样

`iv_payload` 是一个 JSON 对象，反序列化为该区域声明的请求类型。位置数组在调用前被拒绝。`ev_result`
按组件名读取，`ev_version` 搭载在每个应答上。

```mermaid
sequenceDiagram
  participant C as 客户端
  participant E as SOAP-RFC 端点
  participant M as 某个区域模块

  Note over C: iv_operation = SCREEN.READ<br/>iv_payload = 一个 JSON 对象
  C->>E: iv_operation、iv_payload
  Note over E: 位置数组在调用前<br/>就被拒绝
  E->>M: FUNCTION ZBC_ATLAS_BRIDGE_AREA
  M-->>E: ev_status、ev_result、ev_version
  E-->>C: XML 转义文本，解析前先解码
  Note over C: ev_result 按组件名读取，<br/>ev_version 回答"这是我写的代码吗"
```

## 7. 策略逐层判定

策略属于系统。各项检查按一个顺序执行，任何一层都可以在请求离开服务器之前拒绝。拒绝会点名系统与
要改的键。

```mermaid
flowchart LR
  T["工具调用"] --> C1{"capability 开关打开？"}
  C1 -->|"否"| E1["E_CAPABILITY_DISABLED"]
  C1 -->|"是"| C2{"mode 允许<br/>该操作？"}
  C2 -->|"否"| E2["E_MODE_FORBIDDEN"]
  C2 -->|"是"| C3{"包在<br/>允许清单里？"}
  C3 -->|"否"| E3["E_PACKAGE_FORBIDDEN"]
  C3 -->|"是"| C4{"对象名在<br/>允许清单里？"}
  C4 -->|"否"| E4["E_OBJECT_FORBIDDEN"]
  C4 -->|"是"| OK["请求离开服务器"]

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class T step
  class C1,C2,C3,C4 ask
  class E1,E2,E3,E4 stop
  class OK ok
```

## 8. 会话、令牌与重试

每个系统一个 cookie jar、一个 CSRF 令牌。带新令牌的 `403` 触发一次刷新与一次重试；连续三次 `401`
会封住该系统，直到 `adt_session_reset`，因此错误凭据锁不住账号。令牌只在签发它的会话里被接受。

```mermaid
stateDiagram-v2
  [*] --> Cold
  Cold --> Calling: 读取 discovery，取令牌
  Calling --> Calling: 2xx，或系统自己的应答
  Calling --> Refresh: 403，附新令牌
  Refresh --> Calling: 重试一次
  Calling --> Blocked: 连续三次 401
  Blocked --> Cold: adt_session_reset
```

## 9. 草稿、它的 tag 与激活

调用方给出期望的 ETag 时，`adt_object_write` 发送 `If-Match`。写入替换的是未激活版本，所以匹配的是
未激活版本上的 tag。`412` 回答 `E_STALE_WRITE` 并列出两个版本，而不是覆盖一个没人读过的草稿。

```mermaid
stateDiagram-v2
  [*] --> Active: 对象存在且已激活
  Active --> Draft: 写入源码
  Draft --> Active: 激活，并经未激活清单确认
  Draft --> Stale: 用别的会话已替换的 tag 写入
  Stale --> Draft: E_STALE_WRITE，读一个版本，重试
```

## 10. 传输请求的绑定

`adt_transport action=arm` 把一次请求绑定到对象上并带 TTL，写入边界会重新校验。没有请求时回答
`E_TRANSPORT_REQUIRED`；服务器从不替调用方选请求。`$TMP` 对象不需要请求。

```mermaid
flowchart LR
  A["adt_transport action=arm<br/>对象与请求，带 TTL"] --> B["绑定记录<br/>在服务器上"]
  B --> W["写入边界"]
  W --> V{"写入时绑定<br/>仍然有效？"}
  V -->|"是"| GO(["写入继续"])
  V -->|"否"| E["E_TRANSPORT_REQUIRED"]
  T["$TMP 对象"] --> GO

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class A,B,W,T step
  class V ask
  class E stop
  class GO ok
```

## 11. 证明一次删除

删除要由两个证人确认两次：对象文档与源码读取都报告对象已不存在，两轮之间清空缓存。没有包引用的
文档不是对象。挺过这次调用的对象按仍然存在报告，可以重试。

```mermaid
flowchart TD
  D["adt_object_delete"] --> B["先备份对象"]
  B --> X["在系统中 DELETE"]
  X --> W1{"对象文档已消失，<br/>且没有包引用？"}
  W1 -->|"否"| P["仍然存在，<br/>按存在报告"]
  W1 -->|"是"| CL["清空缓存"]
  CL --> W2{"源码读取回 404？"}
  W2 -->|"否"| P
  W2 -->|"是"| G(["已删除"])

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class D,B,X,CL step
  class W1,W2 ask
  class P stop
  class G ok
```

## 12. 一次写落在哪个请求里

所有记录改动的模块都用 ADT 的 `?corrNr=` 传请求号，某一处传错了就会把改动记到别处，所以两条组织器规则做在 HTTP 客户端里，而不是每个调用方各写一遍。组织器答为**任务**的号，上线前换成它的父请求号：带着任务号保存会答 `409 CTS_WBO_API 020`（8.16 实测），同一个保存换成请求号就成功。保存或删除被拒、答复点名"已记在请求 `R`"时，用 `R` 重发一次，因为没有别的号能承载这个对象：锁会静默改回、跨任务移动被拒、`moveobjects` 按类型被拒。`POST` 永不重发，被拒的创建还没有东西可记。能不能写进**别人的**请求由人决定，所以对象类工具在拿到 `confirmForeignRequest: true` 之前以 `E_TRANSPORT_CONSENT` 相拒。

```mermaid
flowchart TD
  A["建、写、改、删<br/>位于会记录改动的包"] --> B{"有请求号吗？<br/>显式传入或 armed"}
  B -->|"没有"| C["E_TRANSPORT_REQUIRED<br/>列出该包可用的请求"]
  C --> D["调用方选一个，<br/>或要求新建"]
  B -->|"有"| E["领域层守卫：读组织器文档"]
  E --> F{"是某个请求的任务吗？"}
  F -->|"是"| G["发送父请求号，<br/>并在答复里点名那个任务"]
  F -->|"不是"| H["原样发送"]
  G --> I{"属主是本人吗？"}
  H --> I
  I -->|"不是"| J["E_TRANSPORT_CONSENT<br/>点名属主、给出两条出路、<br/>什么都没写"]
  I -->|"是"| K["客户端：去空白、大写、<br/>按 TRKORR 截 20 位"]
  K --> L["发送这次写"]
  L --> M{"状态小于 400？"}
  M -->|"是"| Z(["已写入，随后回读"])
  M -->|"否"| N{"是 POST 吗？"}
  N -->|"是"| R["按答复报错<br/>创建永不重发"]
  N -->|"否"| Q{"答复点名了<br/>另一个请求 R 吗？"}
  Q -->|"没有"| R
  Q -->|"有"| S["采纳 R，重发一次"]
  S --> T{"仍然被拒？"}
  T -->|"否"| Z
  T -->|"是"| U["E_LOCKED 并附 transportDecision：<br/>记进 R、在 R 下开自己的任务、<br/>或先释放 R 再新建"]

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class A,C,D,E,G,H,K,L,S step
  class B,F,I,M,N,Q,T ask
  class J,R,U stop
  class Z ok
```

## 13. 对象身上的锁

对象第一次被修改时加锁，这把锁只在一件事上消失，就是承载它的变更请求被释放。释放**任务**只是把它的条目抄进所属请求，锁不变，所以第二个请求拿不走这个对象；释放**请求**才让对象可导入、可被他人编辑。服务器能做的因此只有一件事：把改动记进那个已经锁住它的请求，也就是上面那道守卫与采纳在做的事。锁的一生，按 SAP 的文档：

```mermaid
stateDiagram-v2
  [*] --> 未加锁
  未加锁 --> 锁在任务里: 首次修改，加锁
  锁在任务里 --> 锁在任务里: 后续保存继续传请求号
  锁在任务里 --> 条目已进请求仍锁定: 释放任务，条目抄进请求
  条目已进请求仍锁定 --> 条目已进请求仍锁定: 保存继续记进这个请求
  条目已进请求仍锁定 --> 可释放: 该请求下的任务全部释放
  可释放 --> [*]: 释放请求，锁随之消失
  note right of 条目已进请求仍锁定
    第二个请求拿不走这个对象，
    也没有任何 ADT 动词能移动它
  end note
  note right of 锁在任务里
    写进别人的请求需要同意；
    SAP 会在其中为调用者开一条自己的任务
  end note
```

## 14. 二进制个人试用版：只跑 defaultSystem

发行入口运行一个配置改不动的画像。两道检查都在加载时完成，早于任何凭据解析。除 `defaultSystem`
以外的条目在那里被丢弃：不会读它们的凭据，不会为它们开会话，也没有工具能寻址到它们。关闭的章节
不在 `tools/list` 里。

```mermaid
flowchart TD
  CFG["adt-mcp.config.jsonc<br/>可有任意多项"] --> P["loadConfig<br/>发行画像"]
  P --> Q1{"defaultSystem 指向<br/>已配置的条目?"}
  Q1 -->|"否"| X1["启动即拒绝<br/>E_INVALID_ARGUMENT<br/>无会话、无工具"]
  Q1 -->|"是"| Q2{"该条目 mode = dev?"}
  Q2 -->|"否"| X2["启动即拒绝<br/>E_MODE_FORBIDDEN<br/>无会话、无工具"]
  Q2 -->|"是"| A["Atlas<br/>只加载默认条目"]
  A --> I["其余条目被丢弃<br/>不读凭据、不开会话、不进工具"]
  A --> L["tools/list<br/>1.5、6.3-6.7、7.1-7.2、8.1 不在其中"]
  A --> S["唯一的 ADT 会话"]
  S --> N["不点名系统的调用<br/>跑在 defaultSystem 上"]
  S --> O["点名另一个条目的调用"]
  O --> X3["E_INVALID_ARGUMENT<br/>请求永不发出"]

  classDef step fill:#eaf1fa,stroke:#2f6fa8,stroke-width:1.5px,color:#12314f
  classDef ask fill:#fdf6e3,stroke:#a5712f,stroke-width:1.5px,color:#4a3210
  classDef stop fill:#fdecea,stroke:#b03a2e,stroke-width:1.5px,color:#5c1a13
  classDef ok fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#14361a

  class CFG,P,A,I,L,S,N step
  class Q1,Q2,O ask
  class X1,X2,X3 stop
```

