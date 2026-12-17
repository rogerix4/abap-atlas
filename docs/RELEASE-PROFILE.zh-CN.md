[English](RELEASE-PROFILE.md) · **简体中文**

# 这个发布版本提供什么

原生 server 为 `win32-x64`、`darwin-arm64`、`darwin-x64` 与 `linux-x64` 构建，放在 `native/<platform>/`，
一个平台一个目录，各带自己的 `manifest.json`。`dist/index.js` 启动与当前平台匹配的那一份，启动前按 manifest
校验长度与摘要；包内没有该平台时答 `E_UNSUPPORTED` 并说明找过什么，而不是启动失败。包内不带源码。

## 1. 只启动开发系统

发布的是受限版本，这是发布决定，不是能力上限：同一套代码的完整构建会启动 `startSystems` 命名的每个系统，
不限模式，也不裁剪工具面；只是它不对外发布。下面写的是这个受限版本的行为。

`startSystems` 命名要运行的系统，可以启动任意多个。为 `[]`（全部已配置系统）时，非开发条目在启动时被丢弃；
列表里点名这类条目则会在解析任何凭据之前被拒绝。无论哪种情况，没有启动的系统都没有工具能寻址到。

每个启动的条目必须是开发客户端：`mode: "dev"`。

QAS 与 PRD 客户端不在这个发布的范围内：受限版本按设计不连接它们，完整构建可以。mode 是声明，不是证明：
真正的边界是 SAP 用户的授权，请使用一个在开发客户端之外没有任何权限的技术用户。

## 2. 受限的能力

下表的章节不提供，出于风险管控：它们的影响会超出被修改的对象，或者本来就不该由试用版开这个头。章节号是
`CAPABILITY.md` 的；第 6 章出现两行，因为它的数据模型（6.1-6.2）与服务（6.3-6.7）由不同的开关关闭。

| 不提供 | 章节 | 本来会做什么 |
| --- | --- | --- |
| 包 | 1.5 | 创建或删除包 |
| CDS 与 RAP 数据模型 | 6.1-6.2 | 读、写、校验、删除数据定义（`DDLS`）或访问控制定义（`DCLS`） |
| RAP 与服务 | 6.3-6.7 | 元数据扩展（`DDLX`）、服务定义（`SRVD`）、行为定义（`BDEF`）、注解定义（`DDLA`）、服务绑定（`SRVB`） |
| 增强 | 7.1-7.2 | 建删增强点、增强实现与 BAdI 定义 |
| 传输请求 | 8.1 | 列举、创建、删除或释放请求 |
| GUI 状态与标题 | 12.2 | 读、写、复制、删除 GUI 状态或标题（`CUAD`） |
| SmartForm 与 Smart Style | 12.3 | 读、写、激活、删除 SmartForm（`SSFO`）或 Smart Style（`SSST`） |
| 事务码 | 12.4 | 读、建、改、删事务码（`TRAN`） |
| SMW0 MIME 对象 | 12.5 | 读、上传、删除 SMW0 MIME 对象（`W3MI`） |

其余能力都可用，DDIC 整章都在。写入仍须显式 `corrNr`，server 仍会读请求以校验归属；关闭的是请求的**入口**，
不是往可传输包里写入的能力。传输工作在 SE09/SE10 做，包在 SE21/SE80，增强在 SE18/SE19/SE24，GUI 状态在
SE41，SmartForm 在 SMARTFORMS，事务码在 SE93，SMW0 MIME 对象在 SMW0。

这些章节不在目录里，因此既不出现在 `tools/list`，`adt_help` 也不会作答；点名调用时在请求发出之前就被拒绝：
按工具名、按对象类型（`DDLS`、`DCLS`、`DEVC`、`CUAD`、`SSFO`、`SSST`、`TRAN`、`DDLX`、`SRVD`、`BDEF`、`DDLA`、
`SRVB`、`ENHS`、`ENHO`），或按请求会进入的 ADT 集合。因此 server 提供的目录（`tools/list` 加 `adt_help`）
就是这个发布能做什么的完整说明。限制随包里的 server 一起编译：参数、环境变量与配置键都放宽不了。

## 3. 凭据

`auth` 只说**怎么登录**（`{ "type": "basic" }`），别的不写。用户名、密码，以及 OAuth2 系统的客户端 id 与 secret，
由一次性的登录表单（`adt_auth_login`）问一次，存在这台机器的凭据存储里，一个人一个客户端一条记录。

没有浏览器的机器可以用终端写同一条记录，secret 从 stdin 进，不进 shell 历史：

```bash
printf '%s' 'the-secret' | abap-atlas secret set s4-dev DEVELOPER
abap-atlas secret list
```

SAP 不再接受某条记录时（`401` 或 OAuth 客户端凭据被拒），被拒的那条会被自动删掉，并自动打开本地
登录弹窗让用户重新提供并更新凭据，随后即可重试。

## 4. 核对一个安装

`abap-atlas doctor` 会解析凭据、取 CSRF 令牌、读 discovery，并打印当前系统的有效策略：

```text
policy s4-dev (dev): read,write,activate,data_preview,sql | packages $TMP,Z*,Y*
```

失败的行会点名系统与错误码，任一系统失败时 `doctor` 非零退出。
