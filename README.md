# Forge Console

Forge Console 是 RN Bundle 交付平台的 Web 管理端，与 `forge-server` 配合完成应用、模块、构建、发布和平台资源管理。

当前阶段、后续里程碑和验收边界见 [`docs/roadmap.md`](docs/roadmap.md)。
公开 Common、Feature 和 Android/iOS 参考客户端的完整接入与验收步骤见 [`docs/public-rn-example.md`](docs/public-rn-example.md)。
当前稳定版本为 [`v0.1.0`](docs/releases/v0.1.0.md)。版本变化见 [Changelog](CHANGELOG.md)，兼容与升级规则见[版本与兼容策略](docs/versioning.md)。

## 功能概览

| 模块 | 主要能力 |
| --- | --- |
| 线上现状 | 按模块和环境查看当前生效的全量、比例灰度路由，以及可发布的新构建 |
| 应用管理 | 创建和维护应用、成员、运行环境及客户端接入信息 |
| 模块管理 | 管理 Common/Feature 模块，绑定 GitHub 或 GitLab 仓库，配置构建方式和自动构建分支 |
| 构建管理 | 按应用、模块、环境和状态筛选构建，创建构建并查看失败原因、产物树和执行节点 |
| 发布记录 | 基于构建产物创建全量或比例灰度发布，并维护生效状态 |
| 提测单 | 按需求组织模块构建和测试账号，成员用自己的账号拉到提测单里的包 |
| 代码源管理 | 创建和安装 GitHub App，新建和校验 GitLab 连接 |
| 构建适配器 | 维护可复用的构建配方，模块选用后无需在仓库里放 Dockerfile |
| 存储管理 | 维护 S3 兼容对象存储配置并测试连通性 |
| 环境管理 | 管理运行环境及其绑定的存储配置 |
| 访问令牌 | 生成、保存、启停和删除客户端读取产物 manifest 使用的令牌 |
| 租户与身份源 | 维护租户及可选的飞书登录 adapter |
| 账号设置 | 本地账号修改用户名和密码，保存后轮换当前会话并撤销其他会话 |

所有后台页面均受通用控制台会话保护；本地账号和飞书登录共用同一套角色与资源权限。

## 技术栈

- React 19、TypeScript 6、Vite 8
- React Router、TanStack Query、Zustand、React Hook Form、Motion
- Tailwind CSS 4、shadcn/ui、Lucide React
- AG Grid、ECharts
- Bun、Biome

## 使用 Docker Compose 启动

公共本地环境包含 PostgreSQL、MinIO、Bucket 初始化、Forge Server、Forge Worker 和 Forge Console。两个仓库需要克隆到同一个目录下：

```bash
mkdir forge && cd forge
git clone https://github.com/seaooo-code/forge-server.git
git clone https://github.com/seaooo-code/forge-console.git
cd forge-console
docker compose up --build --wait -d
```

启动完成后可以访问：

| 服务 | 地址或配置 |
| --- | --- |
| Forge Console | <http://127.0.0.1:5173> |
| Forge Server 就绪检查 | <http://127.0.0.1:8080/readyz> |
| MinIO S3 API | `http://127.0.0.1:9000` |
| MinIO 管理界面 | <http://127.0.0.1:9001>，用户名 `forge`，密码 `forge-local-minio` |
| 默认 Bucket | `forge-artifacts` |

完整冒烟验证会检查同域 API 代理、数据库迁移、Worker 模式和数据卷重启持久性，并在通过后保持服务运行：

```bash
./deploy/compose-smoke.sh
```

首次启动后，从服务日志复制 `platform not initialized` 记录里的 `setupToken`，在控制台创建首个租户和本地管理员：

```bash
docker compose logs forge-server
```

初始化不需要飞书。登录后可以在「平台 → 租户」为租户添加飞书 App ID 和 App Secret；启用时再把 `http://127.0.0.1:5173/login/feishu/callback` 加入飞书重定向 URL 白名单。详细规则见 [forge-server 部署文档](https://github.com/seaooo-code/forge-server/blob/main/docs/deployment.md#45-租户与身份源)。

### 公共 Quickstart 端到端验证

公共 Quickstart 使用 `seaooo-code/forge-server` 中的最小 Common/Feature 示例，验证 GitHub 取码、Docker 构建、Common 依赖注入、MinIO 上传、Ed25519 签名、全量发布、Manifest 验签和全部文件的大小与 SHA-256。首次运行前，在控制台「代码源」创建并安装 GitHub App，并授权该仓库。

```bash
FORGE_QUICKSTART_APPLY=1 \
FORGE_QUICKSTART_ADMIN_PASSWORD='实际密码' \
./deploy/quickstart-smoke.sh
```

脚本默认启动 `quickstart` Compose profile，并复用固定的存储、环境、应用、模块和 active 签名密钥；每次执行会新建构建和发布记录，开启“只允许发布已签名构建”，并在验收后删除临时访问令牌。它挂载宿主机的 Docker socket，等同于授予 Worker 控制宿主机的权限，只能用于受信任的仓库。远程环境、已有存储、指定连接或分支等配置见 `./deploy/quickstart-smoke.sh --help`。

也可以单独使用公共校验 CLI 验收已有环境。访问令牌只从环境变量读取；`FORGE_SIGNING_KEYS` 是 `keyId` 到 32 字节 Ed25519 原始公钥 base64 的映射：

```bash
read -rsp 'Forge 访问令牌：' FORGE_ARTIFACT_TOKEN && echo
export FORGE_ARTIFACT_TOKEN
export FORGE_SIGNING_KEYS='{"0123456789abcdef":"<base64-public-key>"}'

bun deploy/verify-artifact-manifest.mjs \
  --base-url https://forge.example.com \
  --application forge-example \
  --environment prod \
  --platform ios \
  --runtime-version rn-v1 \
  --expect-module example-common \
  --expect-module example-feature

unset FORGE_ARTIFACT_TOKEN FORGE_SIGNING_KEYS
```

CLI 会先对 Manifest 中每个模块的原始 payload 做 Ed25519 验签，再下载所有文件并核对签名范围、大小和 SHA-256。令牌只会发送给与 `--base-url` 同源的地址，避免泄露给外部对象存储或 CDN。

### 公共 React Native 客户端闭环

平台 Quickstart 验证最小交付链路；三个独立公开仓库进一步验证真实 RN Bundle 与原生客户端：

- [`forge-example-rn-common`](https://github.com/seaooo-code/forge-example-rn-common)：Common 产物和能力声明；
- [`forge-example-rn-feature`](https://github.com/seaooo-code/forge-example-rn-feature)：Common 依赖注入和 Feature 产物；
- [`forge-example-rn-client`](https://github.com/seaooo-code/forge-example-rn-client)：Android/iOS 下载、验签、原子切换、回滚、加载和上报。

从平台部署、模块配置、构建发布到客户端运行和自动公网冒烟的步骤见 [公共 React Native 示例闭环](docs/public-rn-example.md)。

停止服务不会删除 PostgreSQL 和 MinIO 数据卷：

```bash
docker compose down
```

只有确认不再需要本地数据时才执行 `docker compose down -v`。Compose 中的数据库密码、MinIO 凭据和 `FORGE_SECRET_KEY` 只用于本地开发，不能用于公开或生产部署。

## 本地开发

### 环境要求

- Bun
- 已启动的 `forge-server`
- 已初始化的本地管理员账号；飞书 OAuth 应用可选

### 安装和启动

```bash
bun install
bun run dev
```

Vite 默认监听 `0.0.0.0:5173`，浏览器访问：

```text
http://127.0.0.1:5173
```

本地联调统一使用 `127.0.0.1`，不要和 `localhost` 混用，否则 session cookie 可能无法携带，表现为登录后又回到登录页。

前端默认请求 `http://127.0.0.1:8080`。需要连接其他后端时，复制 `.env.example` 为 `.env.local` 并修改：

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:8080
```

也可以只对当前命令覆盖：

```bash
VITE_API_BASE_URL=http://127.0.0.1:8080 bun run dev
```

### 后端联调配置

本地联调时，`forge-server` 至少需要保持以下 CORS 配置一致：

```dotenv
HTTP_CORS_ALLOW_ORIGINS=http://127.0.0.1:5173,http://localhost:5173
HTTP_CORS_ALLOW_CREDENTIALS=true
```

本地账号调用 `POST /api/v1/auth/local/login`。可选的飞书登录由 `GET /api/v1/auth/feishu/authorize` 发起，回调页面位于 `/login/feishu/callback`。后续请求都通过服务端 session cookie 鉴权，因此本地 CORS 必须允许 credentials。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `bun run dev` | 启动 Vite 开发服务器 |
| `bun run gen:api` | 从 `../forge-server/docs/openapi.json` 生成 `src/api/openapi.ts` 接口类型 |
| `bun run lint` | 使用 Biome 检查格式和基础规则 |
| `bun run lint:fix` | 自动修复 Biome 可处理的问题 |
| `bun run typecheck` | 执行 TypeScript 类型检查 |
| `bun run build` | 类型检查并生成生产产物到 `dist/` |
| `bun run preview` | 本地预览生产构建 |
| `bun run validate` | 依次执行 lint、typecheck 和 build |

## 持续集成

公共 GitHub Actions CI 会在提交到 `main`、`v*` 标签和 Pull Request 时执行以下检查：

- 安装锁定依赖，执行 Biome lint、TypeScript 类型检查和生产构建；
- 从公开的 `forge-server` OpenAPI 快照重新生成接口类型，拒绝未提交的类型漂移；
- 构建默认公共 Docker 镜像，并校验生产 Compose 文件；
- 同时检出前后端仓库，校验 Quickstart profile 和脚本语法，再执行完整 Docker Compose 冒烟验证。

检查全部通过后，`main` 上的提交会发布 `linux/amd64` 和 `linux/arm64` 镜像到 GHCR，标签为 `main` 和 `sha-<提交哈希>`，并通知已配置的 Dokploy 环境重新部署。`vX.Y.Z` 标签会重新执行全部验证，发布同名不可变版本镜像并创建 GitHub Release，但不会触发 Dokploy。只有发布任务有写入 Packages 的权限，其余任务只读；重复提交会取消同一分支或标签上仍在运行的旧任务。后端的格式、构建、静态检查、测试、OpenAPI 快照和镜像构建由 `forge-server` 仓库自己的 CI 验证。

## 参与和许可

Forge Console 使用 [Apache License 2.0](LICENSE) 发布。参与贡献前请阅读 [贡献指南](CONTRIBUTING.md) 和 [行为准则](CODE_OF_CONDUCT.md)；一般问题与安全问题分别按 [支持说明](SUPPORT.md) 和 [安全策略](SECURITY.md) 提交。前端随发行物分发的字体继续使用各自许可证，详见 [第三方许可说明](THIRD_PARTY_NOTICES.md)。

## 项目结构

```text
src/
├── app/              # Provider、React Router、后台布局和导航装配
├── pages/            # 按业务页面收敛的组件、请求、类型和状态
├── components/
│   ├── ui/           # shadcn/ui 原子组件
│   ├── common/       # 跨页面复用的轻业务组件
│   └── layout/       # 页面壳层、筛选栏、表格和状态组件
├── api/              # 两个及以上页面复用的请求层
├── store/            # 登录、主题和应用范围等全局状态
├── types/            # 跨页面共享类型
├── lib/              # Query、AG Grid、ECharts 等基础设施
├── index.css         # Tailwind 入口和全局主题变量
└── main.tsx          # React 挂载入口
```

页面路由以 `src/app/App.tsx` 为准，侧边栏入口以 `src/app/navigation.ts` 为准。完整目录边界和开发规则见 [`docs/frontend-directory-standard.md`](docs/frontend-directory-standard.md) 与 [`AGENTS.md`](AGENTS.md)。

## 生产构建

```bash
bun run validate
```

构建成功后，静态文件输出到 `dist/`。部署时需要让 Web 服务器把 React Router 的未知路径回退到 `index.html`，并在构建阶段提供正确的 `VITE_API_BASE_URL`。

公共容器构建使用根目录的 `Dockerfile`；小米内部平台使用 `Dockerfile.xiaomi`。两者共用 `deploy/nginx.conf`，步骤见 [`docs/deployment.md`](docs/deployment.md)。单机生产部署（含 Dokploy）见其中第 5 节。
