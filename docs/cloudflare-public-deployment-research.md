# Forge 公网部署的 Cloudflare 能力边界

> 核对日期：2026-12-29。外部产品事实只引用 Cloudflare 官方文档。本文针对当前 `forge-console` 与 `forge-server`，不把“理论上可以重写”当成“现有系统可以直接迁移”。

## 结论

| 能力 | 对 Forge 的判断 | 结论 |
| --- | --- | --- |
| 域名、权威 DNS、边缘 TLS | 可托管域名或只托管 DNS，并自动给公网入口签发证书 | **可直接使用** |
| Cloudflare Tunnel | 把现有主机上的 Console/API 暴露到公网，不开放入站端口 | **可直接使用**，但它不是计算平台 |
| Workers Static Assets | 托管 Vite 构建出的 `dist/`，支持 SPA fallback | **可直接使用**；若保持同域 `/api/*`，需增加边缘转发配置 |
| R2 | 当前 AWS SDK 所用的核心 S3 操作和 presigned URL 均受支持 | **可直接使用**，上线前做一次真实 Bucket 冒烟 |
| R2 自定义域 | 适合公开产物/CDN；不能承载现有 S3 presigned URL | **按公开性选择**，私有产物不要直接切换 |
| Cloudflare Containers | 能运行现有语言/镜像，当前在 Workers Paid 可用，也支持 Docker-in-Docker | **需要改造和 PoC**，不作为第一期唯一运行环境 |
| D1 | SQLite 语义，不兼容 PostgreSQL 协议、SQL 和事务模型 | **不能替代当前 PostgreSQL** |
| Workers | 可做静态托管、边缘代理和轻量接口，不能原样运行长驻 Go/Echo 进程 | **不能直接替代 Go API/worker** |
| Queues | 能做消息队列；外部 Go 进程可用 HTTP pull 消费 | **需要改造**，不能直接接管现有 PostgreSQL 任务队列 |

第一期建议保留 PostgreSQL 和现有 Go 进程，把 Cloudflare 用在 DNS/TLS、Tunnel、Console 静态资源和 R2。这样已经把公网入口、证书、对象存储和前端分发交给 Cloudflare，同时避免先重写数据库层和构建编排。

## 当前 Forge 的约束

- `forge-console` 是 Vite 静态 SPA，构建结果为 `dist/`，React Router 深层路径需要回退到 `index.html`。
- `forge-server` 是长驻 Go/Echo API，并在进程内运行周期任务。
- API、迁移工具和 worker 通过 `pgx` 使用 PostgreSQL 15+；任务领取依赖 `FOR UPDATE SKIP LOCKED`，多实例协调还使用 advisory lock、显式事务和 savepoint。
- `forge-worker` 会长时间轮询、续租任务；`dockerfile`/`adapter` 模式需要 Git、Docker daemon 和临时工作区，`gitlab_ci` 模式会等待远端流水线并搬运产物。
- 对象存储层已使用 AWS SDK for Go v2，覆盖 `HeadBucket`、`GetObject`/Range、`PutObject`、`DeleteObject` 和 GET/PUT presign。

这些约束决定了 R2 是配置级替换，而 D1、Workers 和 Queues 都不是。

## 可直接使用

### 域名、DNS 与 TLS

[Cloudflare DNS](https://developers.cloudflare.com/dns/) 是所有套餐可用的权威 DNS。域名可以继续放在现有注册商，只把 nameserver 委派给 Cloudflare；也可以转入 [Cloudflare Registrar](https://developers.cloudflare.com/registrar/)，Registrar 同样支持所有套餐，按注册局和 ICANN 成本计费。Registrar 是可选项，不是使用 Cloudflare DNS 的前提。

[Universal SSL](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/) 会为已激活且经过代理的域名自动签发、续期和部署公网可信证书。完整 zone 的默认证书覆盖根域和一级子域，因此 `forge.example.com`、`api.example.com` 这类入口可直接覆盖。更深层的子域需要 Total TLS 或高级证书。

如果使用有公网地址的源站，源站到 Cloudflare 之间应使用 [Full (strict)](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/)；源站证书可以是公网 CA 证书或 [Cloudflare Origin CA](https://developers.cloudflare.com/ssl/origin-configuration/origin-ca/)。Origin CA 证书只受 Cloudflare 信任，关闭代理后浏览器会报不受信任，不能把它当作通用公网证书。

### Cloudflare Tunnel

[Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/) 在所有套餐可用。`cloudflared` 从源站建立仅出站的加密连接，源站不需要公网 IP 或开放入站端口。单个 tunnel 默认维持四条长连接并跨两个 Cloudflare 数据中心，也可以运行多个 `cloudflared` replica。

它适合第一期直接承载现有部署：

1. 在运行 Forge 的主机或同一私网内运行 `cloudflared`。
2. 把公网 hostname 映射到现有 Nginx/Console 入口，由 Nginx 继续把 `/api/*` 转发给 Go API。
3. PostgreSQL 不暴露到公网；只允许 API、worker 和迁移进程从内网访问。

Tunnel 只解决安全入站和边缘接入。主机、进程编排、持久化、备份和扩缩容仍由现有服务器或其他计算平台负责。

### Console 静态托管

[Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/) 可以直接上传 `dist/` 并由 Cloudflare 缓存分发；将 `assets.not_found_handling` 设置为 `single-page-application` 后，未命中静态文件的导航会回退到 `index.html`，符合当前 React Router 的要求。

两种落地方式都成立：

- **最少改动**：Console 与 API 仍在一台主机，经 Tunnel 暴露同一个域名。
- **更多使用 Cloudflare**：Console 放 Workers Static Assets，API 用独立子域经 Tunnel 暴露；这需要现有 `VITE_API_BASE_URL` 和服务端 CORS 配置。若仍要求同域 `/api/*`，则增加一个 Worker，在 `/api/*` 上转发到 API origin，其余路径交给静态资产。

### R2 作为对象存储

[R2 的 S3 兼容接口](https://developers.cloudflare.com/r2/api/s3/api/) 使用 `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`，region 为 `auto`。Forge 当前需要的 `HeadBucket`、`GetObject`（含 Range）、`PutObject` 和 `DeleteObject` 均已实现，因此不需要重写存储接口。R2 并非完整实现 AWS S3，ACL、Bucket Versioning、Object Lock、对象 Tagging 等能力缺失或不完整，但 Forge 当前路径没有依赖这些能力。

建议在 Forge 的存储配置中使用：

```text
Endpoint: https://<ACCOUNT_ID>.r2.cloudflarestorage.com
Region: auto
Bucket: <R2 bucket name>
Access Key / Secret Key: R2 API token 生成的 S3 凭据
Force Path Style: false
Public Base URL: 私有 Bucket 留空；只有明确公开时才填自定义域
```

[R2 presigned URL](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) 支持 GET、HEAD、PUT、DELETE，有效期为 1 秒至 7 天。Forge 默认 15 分钟及构建依赖所用的较长 TTL 都在支持范围内。URL 是 bearer token，获得链接的人在过期前都能执行已签名操作，因此仍应保持短 TTL，避免写入日志或分析系统。R2 的 presigned URL 只能使用 S3 API 域名，**不能换成自定义域**。

[R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/) 只影响浏览器跨域请求：

- API/worker 通过 AWS SDK 访问 R2 不需要 CORS。
- 浏览器 JavaScript 直接使用 presigned GET/PUT 时，必须给 Bucket 配置精确的 `AllowedOrigins`、`AllowedMethods` 和客户端实际发送的 `AllowedHeaders`。
- CORS 不是鉴权。presigned URL 负责授权，CORS 只决定浏览器是否允许页面读取响应。
- 过期的 presigned URL 返回 403 时不带 CORS 响应头；若前端必须读取详细错误，应提前刷新 URL 或经 API 转发。

[R2 自定义域](https://developers.cloudflare.com/r2/buckets/public-buckets/) 会把 Bucket 作为公开 HTTP 内容源，并可使用 Cache、WAF、Access 和 Bot Management。它适合不敏感、内容寻址或可公开缓存的 RN 产物。`r2.dev` 地址有速率限制且官方仅建议开发使用，生产应使用自定义域。若产物必须保持私有，应继续使用 S3 API 域名的 presigned URL，或另行设计 Worker/WAF 鉴权；不要仅因需要好看的 URL 就公开 Bucket。

## 需要改造或验证

### Cloudflare Containers

[Containers 概览](https://developers.cloudflare.com/containers/) 当前写明在 **Workers Paid** 可用，主文档没有再把 Containers 整体标成 beta。它能运行任意语言和已有 Linux 容器镜像，但每个实例由 Worker/Durable Object 代码启动、路由和管理，并不是把现有 Docker Compose 原样导入。

对 Forge 的关键限制是：

- [官方 FAQ](https://developers.cloudflare.com/containers/faq/) 明确说明磁盘默认是临时的；实例休眠后再次启动会从镜像得到全新磁盘。Cloudflare 不设置固定最长运行时间，但也不保证实例能持续运行某个时长，宿主机重启等事件可以中断活跃实例。
- 当前没有内建的无状态应用自动扩缩容，需要由 Worker 在固定实例池间路由，或自行控制实例生命周期。冷启动通常为 1–3 秒。
- [实例限制](https://developers.cloudflare.com/containers/platform/limits/) 默认最高为单实例 8 vCPU、24 GiB 内存和 40 GB 磁盘；具体额度可申请提高。
- 文件系统 [snapshot](https://developers.cloudflare.com/containers/guides/snapshots/) 仍是 public beta，只支持 Durable Object 调度策略；snapshot 不保存内存或进程，是不可变的、绑定创建时镜像版本，最大 20 GB，创建或最近恢复后保留 30 天。它不能当 PostgreSQL 数据卷。
- 官方 FAQ 已支持 Durable Object 调度策略下的 Docker-in-Docker，但需要 `docker:dind`、root daemon 和启动就绪处理。

因此：

- **Go API**：镜像本身能运行，但需要增加 Worker/Durable Object 入口、实例启动/监控、健康检查、固定池路由和中断恢复。API 进程中的周期任务还要确保实例停止后能重新启动，不能依赖“永不休眠”。数据库仍放外部 PostgreSQL。
- **`gitlab_ci` worker**：可在 Container 中运行，但长时间等待、中断重入、日志和临时盘容量要做实测。
- **Docker 构建 worker**：技术上可用 Docker-in-Docker，但当前公共 worker 镜像没有 Git/Docker，需要制作专用镜像，并验证嵌套构建性能、40 GB 默认磁盘上限、镜像缓存丢失和宿主中断后的租约接管。

Containers 值得做第二阶段 PoC，但第一期不应同时把 API、PostgreSQL 和全部构建能力押在它上面。

### Cloudflare Queues

[Queues](https://developers.cloudflare.com/queues/) 适合传递“有一个构建需要处理”这类消息，但不是执行 Git/Docker 的环境。[投递语义](https://developers.cloudflare.com/queues/reference/delivery-guarantees/) 默认是 at-least-once，消费者必须幂等去重。主要[限制](https://developers.cloudflare.com/queues/platform/limits/)包括单消息 128 KB、最长保留 14 天、Worker push consumer 单次最长 15 分钟、CPU 最多 5 分钟。

[HTTP pull consumer](https://developers.cloudflare.com/queues/configuration/pull-consumers/) 可以让任意语言和 Cloudflare 外部基础设施消费消息，官方明确把它定位给现有基础设施或长任务。单次 visibility timeout 最长 12 小时，消费者需要用 lease ID ack 或 retry。

现有 Forge 不能只改一个连接串就切换：构建记录、排队顺序、同模块串行约束、租约续期、取消、接管、队列指标和事务内入队目前都在 PostgreSQL 中。可选的渐进改造是把 PostgreSQL 继续作为事实来源，Queues 只作为唤醒通知；若完全迁移，则必须重新设计幂等键、消息与数据库提交的一致性、取消和超过保留期的补偿扫描。

## 不能替代

### D1 不能替代当前 PostgreSQL

[D1](https://developers.cloudflare.com/d1/) 是带 **SQLite SQL 语义**的 serverless 数据库，通过 Workers binding 或 HTTP API 使用，不提供 PostgreSQL wire protocol。官方的[导入说明](https://developers.cloudflare.com/d1/best-practices/import-export-data/#known-limitations)也明确指出 PostgreSQL 的类型和 SQL 语法不能直接导入 D1。

即使忽略协议差异，事务和并发模型也不匹配：

- D1 [拒绝](https://developers.cloudflare.com/d1/sql-api/sql-statements/#transactions)从 Worker binding 或 REST API 执行 `BEGIN`、`COMMIT`、`ROLLBACK`、`SAVEPOINT` 等事务控制语句，多语句原子提交要改用 `batch()`。
- 单个 D1 数据库在 paid plan 的[上限](https://developers.cloudflare.com/d1/platform/limits/)是 10 GB，且不可提高；单条查询最长 30 秒。
- 单个 D1 数据库本质上单线程，一次处理一个查询；并发过高会排队，队列满后返回 overloaded。

Forge 则直接依赖 `pgx`、PostgreSQL 类型/DDL、显式事务、savepoint、`FOR UPDATE SKIP LOCKED` 和 advisory lock。迁移到 D1 等于重写整个 repository、迁移体系、任务领取和多实例协调，不是数据库替换。第一期应使用外部托管 PostgreSQL 或自建 PostgreSQL；D1 只适合未来独立、SQLite 语义的新模块。

### Workers 不能直接承载现有长驻 Go 进程

[Workers 的一等语言](https://developers.cloudflare.com/workers/languages/)是 JavaScript、TypeScript、Python 和 Rust。Go 只能编译成 Wasm 使用；[WASI](https://developers.cloudflare.com/workers/runtime-apis/webassembly/#webassembly-system-interface-wasi) 仍是实验性且只实现部分 syscall，Workers 也不支持线程。现有 Echo 二进制、文件系统、子进程、Git 和 Docker daemon 因此不能原样运行。

[Workers 限制](https://developers.cloudflare.com/workers/platform/limits/)还包括每 isolate 128 MB 内存，paid HTTP 请求默认 30 秒 CPU、可配置到 5 分钟。HTTP 请求只要客户端保持连接就没有固定 wall-clock 上限，但客户端断开、响应结束或运行时更新后工作可能被取消；这不等于一个持续轮询的 daemon。Queue consumer 的 wall-clock 也只有 15 分钟。

Workers 很适合本项目的静态资源、反向代理、缓存、请求规范化或以后新增的轻量边缘接口；若要把整个 Go API 搬进去，需要按 Workers 事件模型重写，而不是交叉编译一次。需要保留现有 Go 程序时，应选择普通容器/VM，或对 Cloudflare Containers 做 PoC。

## 推荐的第一期边界

```text
用户
  -> Cloudflare DNS + Universal SSL
  -> Workers Static Assets 或 Tunnel 后的现有 Nginx（Forge Console）
  -> Cloudflare Tunnel（Forge Go API）
       -> 外部 PostgreSQL
       -> Cloudflare R2
       -> 现有 forge-worker（VM/普通容器）
```

按风险从低到高推进：

1. 先配置 Cloudflare zone、DNS、Universal SSL 和 Tunnel，让现有同域部署安全上线。
2. 建 R2 Bucket，用测试租户完成 `HeadBucket`、上传、Range 下载、删除、GET presign 和私有依赖构建冒烟，再替换 MinIO/S3 配置。
3. 如需减少源站流量，再把 Console 放到 Workers Static Assets；决定使用独立 API 子域还是 Worker 同域代理。
4. PostgreSQL 保持不变。
5. 另开 PoC 验证 Containers 的 Go API、`gitlab_ci` worker 和 Docker-in-Docker worker，不把 PoC 与首次公网发布绑在一起。
6. 只有在确实需要解耦 PostgreSQL 轮询时再引入 Queues，并保留数据库补偿扫描和幂等处理。
