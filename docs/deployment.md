# 部署说明

Forge Console 是纯静态 SPA：Bun 构建出 `dist/`，用 Nginx 托管。登录和所有数据都依赖 forge-server，前端容器本身不保存状态。公共生产镜像默认不代理后端请求，本地 Compose 通过独立路由文件提供同域 API 代理。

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

## 5. 验证

部署后依次检查：

1. `GET /_check_domain_health` 返回 `OK`；
2. 打开首页和任意深层路径（如 `/builds`）都能加载页面，刷新不出现 404；
3. `GET /api/v1/ping` 返回 forge-server 的 JSON，而不是 404，说明 `/api/` 转发规则生效；
4. 使用本地管理员登录；若启用了飞书，再验证一次飞书登录。
