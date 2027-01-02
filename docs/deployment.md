# 部署说明

Forge Console 是纯静态 SPA：Bun 构建出 `dist/`，用 Nginx 托管。登录和所有数据都依赖 forge-server，前端容器本身不保存状态。公共生产镜像默认不代理后端请求，本地和生产 Compose 通过独立路由文件提供同域 API 代理。

## 1. 公共本地环境

根目录 [`compose.yaml`](../compose.yaml) 编排 PostgreSQL 17、MinIO、`forge-artifacts` Bucket 初始化、Forge Server、只处理 `gitlab_ci` 的 Forge Worker，以及 Forge Console。它只使用公共镜像和公共包源。

`forge-console` 与 `forge-server` 必须位于同一个父目录：

```text
forge/
├── forge-console/
└── forge-server/
```

在 `forge-console` 目录执行：

```bash
docker compose up --build --wait -d
```

Compose 会等待 PostgreSQL、MinIO Bucket 初始化和 Forge Server 就绪后再启动控制台。访问地址如下：

| 服务 | 地址 |
| --- | --- |
| Forge Console | `http://127.0.0.1:5173` |
| Forge Server | `http://127.0.0.1:8080` |
| MinIO S3 API | `http://127.0.0.1:9000` |
| MinIO 管理界面 | `http://127.0.0.1:9001` |

MinIO 的本地用户名是 `forge`，密码是 `forge-local-minio`。PostgreSQL 不映射宿主机端口，检查数据库时使用：

```bash
docker compose exec postgres psql -U forge -d forge
```

完整验证脚本 [`deploy/compose-smoke.sh`](../deploy/compose-smoke.sh) 会构建并启动环境，然后检查：

- 控制台健康检查与 React Router 深层路径；
- 控制台 `/api/v1/ping` 到 Forge Server 的同域代理；
- Forge Server `/readyz` 与 PostgreSQL 迁移记录；
- Worker 以 `gitlab_ci` 模式启动；
- `forge-artifacts` Bucket 存在；
- PostgreSQL 和 MinIO 重启后，迁移记录与 Bucket 仍然存在。

```bash
./deploy/compose-smoke.sh
```

公共 GitHub Actions CI 会在临时 runner 中执行同一脚本，并在任务结束时删除该 runner 上的容器和命名卷。开发机本地执行仍会保留服务和数据，便于继续调试。

脚本通过后保留服务和命名卷。`docker compose down` 只停止并删除容器；`docker compose down -v` 还会删除本地数据库和对象存储数据，只应在确认不需要这些数据时使用。

执行 `docker compose logs forge-server` 获取 `setupToken`，再按 README 创建首个租户和本地管理员；初始化不需要飞书应用。Compose 中的固定凭据只供本机开发，不能用于生产环境。

## 2. 镜像

根目录 [`Dockerfile`](../Dockerfile) 分两个阶段：

| 阶段 | 镜像 | 说明 |
| --- | --- | --- |
| 构建 | `oven/bun:1.4.3` | 从 npm 公共仓库按 `bun.lock` 安装依赖，再执行 `bun run build` |
| 运行 | `nginx:1.29-alpine` | 使用 Nginx 官方镜像加载 [`deploy/nginx.conf`](../deploy/nginx.conf) |

- 默认镜像只依赖 Docker Hub 和 npm 公共仓库，不需要公司网络。
- 只使用标准 Dockerfile 语法，本地 Docker 和不支持 BuildKit 扩展的构建平台都能构建。
- 构建参数：

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/` | 后端地址，构建时写入产物。`/` 表示与后端同域（推荐）；不同域时传完整地址，例如 `https://forge-api.example.com` |
| `BUN_IMAGE` / `RUNTIME_IMAGE` | 见上表 | 需要升级或代理基础镜像时覆盖 |

本地构建并试运行：

```bash
docker build -t forge-console:local .
docker run --rm -p 18081:80 forge-console:local
```

小米内部平台使用 [`Dockerfile.xiaomi`](../Dockerfile.xiaomi)。该文件保留 MICR 基础镜像、公司 npm 源和内网 apt 源，不属于公共构建路径：

```bash
docker build -f Dockerfile.xiaomi -t forge-console:xiaomi .
```

## 3. Nginx 行为

| 路径 | 行为 |
| --- | --- |
| `/_check_domain_health` | 返回 200 `OK`，供 Matrix 容器健康检查使用 |
| `/assets/*` | 带内容哈希的构建产物，`Cache-Control: public, max-age=31536000, immutable`，文件不存在时返回 404 |
| `/api/*`、`/healthz`、`/readyz`、`/metrics`、`/openapi.json` | 公共镜像默认返回 404。这些路径应由负载均衡转发给 forge-server，落到前端容器说明转发规则没配好 |
| 其他路径 | 有对应文件就返回文件，否则回退到 `index.html`（`Cache-Control: no-cache`），由 React Router 处理 |

访问日志写 stdout，错误日志写 stderr。

默认后端路径规则在 [`deploy/nginx.routes.conf`](../deploy/nginx.routes.conf)。本地 Compose 只把 [`deploy/nginx.compose-routes.conf`](../deploy/nginx.compose-routes.conf) 挂载到同一个 include 路径，把 `/api/` 代理到 `forge-server:8080`；运维端点继续拒绝从控制台端口访问。

## 4. 部署到 Matrix

### 4.1 平台准备

1. 在 IAM 资源树上建项目节点（或使用已有节点），Matrix 应用必须挂在项目节点下。
2. 在 MICR（IAM 版本）建命名空间，用于存放镜像。
3. 在 Matrix 创建应用，代码仓库选 `git.n.xiaomi.com/yangchenhui1/forge-console`，Dockerfile 路径为根目录 `Dockerfile.xiaomi`。
4. 创建部署空间：
   - 容器端口 `80`；
   - 健康检查方式 HTTP，路径 `/_check_domain_health`，端口 `80`；
   - 不同后端地址的环境各建一个部署空间，通过构建参数 `VITE_API_BASE_URL` 区分。同域部署时所有环境都用默认值 `/`，不需要区分。

### 4.2 域名与转发（推荐同域）

在 Matrix 的域名配置里，给同一个域名配两条转发规则：

| 路径 | 转发到 |
| --- | --- |
| `/api/` | forge-server |
| `/`（其余所有路径） | forge-console |

同域部署时浏览器请求都是同源的，不需要配 CORS，控制台 session cookie 也不涉及跨站。Matrix 不能新建二级域名，只能使用已有域名或走集团审批申请。

如果前后端只能用不同域名：构建时传 `VITE_API_BASE_URL=https://<后端域名>`，并在 forge-server 配置 `HTTP_CORS_ALLOW_ORIGINS=https://<前端域名>`、`HTTP_CORS_ALLOW_CREDENTIALS=true`。两个域名要属于同一个站点（例如都在 `mioffice.cn` 下），否则 `SameSite=Lax` 的 session cookie 不会随请求发送。

### 4.3 后端配置

前端域名确定后，forge-server 需要同步修改：

- 每个租户使用的飞书应用都要把 `https://<前端域名>/login/feishu/callback` 加进重定向 URL 白名单；回调地址由前端按自身域名传给后端，不需要单独的服务端环境变量；
- 公网 HTTPS 环境确认 `FORGE_AUTH_COOKIE_SECURE=true`；非 `local` 环境默认开启；
- 不同域部署时按 4.2 配置 CORS。

## 5. 单机生产部署（Docker Compose / Dokploy）

[`deploy/compose.production.yaml`](../deploy/compose.production.yaml) 在一台机器上运行 PostgreSQL、Forge Server、Forge Worker 和 Forge Console，适合自用和小范围使用。它只拉取 GHCR 上已发布的镜像（`linux/amd64` 和 `linux/arm64`），不包含对象存储，构建产物放在外部 S3 兼容服务里。

对外入口只有 `forge-console` 的 80 端口：`/api/` 由控制台的 Nginx 转发给 `forge-server`，运维端点返回 404。HTTPS 由前面的反向代理或隧道终止，不要把 80 端口直接暴露到公网。

`forge-worker` 挂载了宿主机的 `/var/run/docker.sock`，能访问它等于能控制宿主机上的所有容器。只构建受信任的仓库，不要让外部用户提交构建。

### 5.1 环境变量

以 [`deploy/production.env.example`](../deploy/production.env.example) 为模板：

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `FORGE_PUBLIC_URL` | 是 | 对外地址，例如 `https://forge.example.com`，末尾不带斜杠。GitHub App 回调、webhook、CORS 和通知链接都由它生成 |
| `POSTGRES_PASSWORD` | 是 | 数据库密码，会拼进连接串，只用字母和数字。数据库首次启动后再改这个变量不会修改已有密码 |
| `FORGE_SECRET_KEY` | 是 | 加密主密钥，部署后不能更换。单独备份，只有数据库备份而没有它时，已加密的凭证无法恢复 |
| `FORGE_SERVER_TAG`、`FORGE_CONSOLE_TAG` | 否 | 镜像版本。生产环境推荐使用完整版本标签，例如 `v0.1.0`；精确定位持续构建时可填 `sha-<完整提交哈希>` |
| `FORGE_WORKER_CONCURRENCY` | 否 | 同时执行的构建数，默认 1 |
| `GITHUB_APP_NAME` | 否 | GitHub App 的名称前缀 |
| `OTEL_ENABLED` | 否 | 设为 `true` 时 `forge-server` 导出每个请求的耗时，默认关闭。只导出耗时，不含请求体和响应体 |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | 否 | 接收耗时数据的 OTLP HTTP 地址，要写完整路径，见 5.4 |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | 否 | 发送时附带的请求头，格式 `名称=值`，多个用逗号分隔 |

### 5.2 用 Dokploy 部署

1. 新建 Compose 服务，来源选本仓库的 `main` 分支，Compose 路径填 `./deploy/compose.production.yaml`。
2. 在 Environment 里填写 5.1 的变量。
3. 在 Domains 里给 `forge-console` 添加域名，容器端口 `80`，路径 `/`。TLS 在 Cloudflare Tunnel 等上游终止时不需要在 Dokploy 里启用 HTTPS。
4. 部署，等 `forge-server` 和 `forge-console` 变为健康。
5. 使用 Cloudflare Tunnel 时，把域名指向 Traefik 的 HTTP 端口，例如 `http://localhost:80`。
6. 在 `forge-server` 日志里取 `setupToken`，按 [forge-server 部署文档 4.5 节](https://github.com/seaooo-code/forge-server/blob/main/docs/deployment.md#45-租户与身份源)创建首个租户和本地管理员。这个账号就是 SuperAdmin，初始化不需要飞书应用。
7. 在 Backups 里为 `postgres` 服务配置定时备份，数据库名和用户都是 `forge`，并实际恢复一次。

GHCR 上首次发布的镜像默认是私有的。在 GitHub 的 Packages 页面把 `forge-server`、`forge-worker`、`forge-console` 改成公开，或在部署机上先登录 `ghcr.io`。

不使用 Dokploy 时直接执行下面的命令，再让自己的反向代理加入 Compose 网络访问 `forge-console:80`：

```bash
docker compose --env-file <环境变量文件> -f deploy/compose.production.yaml up -d --wait
```

### 5.3 升级和回滚

- 生产环境应固定完整版本标签。模板当前使用 `v0.1.0`；`main` 只适合持续验证和主动跟随主分支的开发部署。完整兼容边界和发布流程见[版本与兼容策略](versioning.md)。
- 升级前先备份数据库。数据库迁移在新版本启动时自动执行，没有反向迁移。
- 合并到 `main` 后，CI 先发布镜像，再由 `Deploy to Dokploy` 任务通知 Dokploy 重新部署，`forge-server` 和 `forge-console` 两个仓库都是如此。任务成功只表示 Dokploy 已接受部署，部署结果在 Dokploy 的 Deployments 页查看。
- 创建 `vX.Y.Z` 标签会发布版本镜像和 GitHub Release，不会自动部署现有 Dokploy 环境。确认版本产物可用后，手工修改两个镜像标签并部署。
- 自动部署需要在两个仓库的 Actions secrets 中都设置 `DOKPLOY_DEPLOY_WEBHOOK`，值为 Dokploy 中 Compose 服务 Deployments 页的 Webhook URL，并保持该服务的 Autodeploy 开启。这个地址可以直接触发部署，不要写进代码或日志。
- 自动部署失败或需要手动更新时，等镜像发布完，在 Dokploy 点一次 Deploy，或重新执行 `up -d`；使用默认标签 `main` 时，每次部署都会拉取最新镜像。
- 固定版本时先升级 `FORGE_SERVER_TAG`，再升级 `FORGE_CONSOLE_TAG`。
- 回滚时优先改回上一个完整版本标签；需要定位到未正式发布的构建时使用 `sha-<完整提交哈希>`。如果新版本的迁移与旧版本不兼容，需要同时恢复升级前的数据库备份。
- 重新部署时 worker 最多等 2 分钟，没完成的构建会放回队列重新执行。
- 构建会在宿主机上积累 BuildKit 缓存，磁盘紧张时执行 `docker builder prune`。

### 5.4 观测接口耗时（可选）

[`deploy/compose.openobserve.yaml`](../deploy/compose.openobserve.yaml) 单独部署一个 [OpenObserve](https://github.com/openobserve/openobserve)，用来查看各接口的平均耗时、P95 和最慢的请求。它停机时 Forge 照常工作，只是那段时间的耗时数据可能丢失。

1. 先给看板域名加上访问控制（例如 Cloudflare Access），再开放域名。
2. 新建 Compose 服务，Compose 路径填 `./deploy/compose.openobserve.yaml`，设置 `ZO_ROOT_USER_EMAIL`、`ZO_ROOT_USER_PASSWORD`、`ZO_WEB_URL`（看板的对外地址）和 `FORGE_NETWORK`（`forge-server` 所在的 Docker 网络名，用 `docker network ls` 查看）。给 `openobserve` 添加域名，容器端口 `5080`。不要打开 Autodeploy。
3. 登录后在 Data sources 页取写入令牌，它只能写入，不能查询。把 `邮箱:写入令牌` 做 base64 编码。
4. 在 Forge 的环境变量里设置下面三项，重新部署 Forge：

```dotenv
OTEL_ENABLED=true
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=http://openobserve:5080/api/default/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS=authorization=Basic <上一步的编码结果>
```

5. 在 Dashboards 页导入 [`deploy/openobserve-dashboard.json`](../deploy/openobserve-dashboard.json)。

不再需要时把 `OTEL_ENABLED` 改回 `false`，重新部署 Forge，再停掉 OpenObserve。

### 5.5 用 Grafana 看接口耗时（可选）

[`deploy/compose.grafana.yaml`](../deploy/compose.grafana.yaml) 部署一个 Grafana，查询 5.4 的 OpenObserve，并自动带上“Forge 接口耗时”看板。数据仍存在 OpenObserve，停掉 Grafana 不影响采集。登录只接受 Cloudflare Access 签发的令牌，所以必须先有 Access。

1. 在 Cloudflare Access 里为 Grafana 的域名新建应用，记下团队域名（`<团队名>.cloudflareaccess.com`）和应用的 AUD 标识。
2. 在 OpenObserve 里新建一个专用账号。开源版只有管理员角色，数据源配置只放行查询接口 `_search`。
3. 新建 Compose 服务，Compose 路径填 `./deploy/compose.grafana.yaml`，设置下面的变量。给 `grafana` 添加域名，容器端口 `3000`。不要打开 Autodeploy。

```dotenv
GRAFANA_URL=https://<Grafana 的域名>
CF_ACCESS_TEAM_DOMAIN=<团队名>.cloudflareaccess.com
CF_ACCESS_AUD=<应用的 AUD 标识>
OPENOBSERVE_NETWORK=<OpenObserve 服务的应用名>_default
OPENOBSERVE_USER=<第 2 步的账号>
OPENOBSERVE_PASSWORD=<第 2 步的密码>
```

首次启动要从 `grafana.com` 下载 Infinity 插件。

看板由 [`deploy/grafana-dashboard.json`](../deploy/grafana-dashboard.json) 提供，页面上的修改不会保存到它里面。改文件后把 `compose.grafana.yaml` 里的 `forge.config-version` 加一再部署，否则 Compose 不会重建容器，看板也不会更新。“最慢的请求”里的链接指向看板变量 `openobserve_url`，换域名时要一起改。

## 6. 验证

部署后依次检查：

1. `GET /_check_domain_health` 返回 `OK`；
2. 打开首页和任意深层路径（如 `/builds`）都能加载页面，刷新不出现 404；
3. `GET /api/v1/ping` 返回 forge-server 的 JSON，而不是 404，说明 `/api/` 转发规则生效；
4. 使用本地管理员登录；若启用了飞书，再验证一次飞书登录。
5. 从左下角用户菜单进入「账号设置」，验证当前密码校验、用户名或密码修改，以及当前会话持续可用。
