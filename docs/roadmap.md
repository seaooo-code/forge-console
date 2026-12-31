# Forge 路线图

最后核对：2026-12-31

本文是 Forge 项目的跨仓库规划入口，覆盖 `forge-console`、`forge-server`、公共示例和采用方接入。本文只维护优先级、状态、依赖和验收边界。具体协议与实现方案以对应设计文档为准。文中的 `forge-server/...` 路径指向同级后端仓库。

路线图按依赖顺序组织，不代表日历承诺。每个里程碑开始前，需要补齐负责人和计划完成时间。

## 优先级原则

Forge 先按开源项目的标准建设，再推进单一公司的客户端落地。

1. 公共网络中的构建、部署和贡献流程优先于公司内部接入。
2. 核心能力使用通用模型和公开依赖。特定公司的能力放入适配器、示例或独立部署文档。
3. 新用户应能从公开仓库完成安装、启动和最小交付闭环。
4. 公司客户端接入用于验证协议，但不阻塞开源版本发布。

## 目标与当前阶段

Forge 的目标是提供通用的 RN Bundle 构建与交付能力。平台负责代码源接入、构建编排、产物存储、发布路由、测试交付和客户端协议。目标架构通过适配器接入身份源、通知、代码托管和具体构建工具链。

后端与控制台已经完成主要产品链路、本地管理员身份源第一期和开源发布基线。公共 Quickstart、真实 RN 示例、参考客户端及公网验证已经形成闭环。项目当前进入稳定发布与生产运维阶段，重点是供应链安全、升级验证、Worker 隔离和日志脱敏。

## 状态定义

| 状态 | 含义 |
| --- | --- |
| 已完成 | 已进入主分支，并满足当前验收边界 |
| 进行中 | 已有明确负责人和正在合并的实现 |
| 待启动 | 范围和目标已经明确，尚未进入实现 |
| 待决策 | 需要维护者先确定方案或边界 |
| 阻塞 | 未完成前不能达到当前里程碑 |
| 暂缓 | 不属于当前里程碑，出现明确需求后再排期 |

## 已完成基线

以下能力不再列入待办。后续只维护缺陷和增量需求。

| 能力 | 当前范围 | 主要依据 |
| --- | --- | --- |
| 平台资源 | 租户、应用、环境、模块、代码源、存储、构建适配器和访问令牌 | `forge-server/docs/tenants.md`、`forge-server/docs/build-adapters.md` |
| 构建 | Dockerfile、构建适配器、GitLab CI、构建变量、依赖注入、日志、取消、重试和同分支串行 | `forge-server/docs/build-control.md`、`forge-server/docs/gitlab-ci-build.md` |
| 发布 | 全量与比例灰度、渠道、停用、回滚、操作记录、拉包统计和分阶段放量 | `forge-server/docs/release-operations.md`、`forge-server/docs/channels.md`、`forge-server/docs/release-rollouts.md` |
| 质量与安全 | 包签名、发布健康、灰度自动停用、租户隔离、角色权限和审计日志 | `forge-server/docs/artifact-signing.md`、`forge-server/docs/release-health.md`、`forge-server/docs/permissions.md`、`forge-server/docs/audit-logs.md` |
| 测试交付 | 提测单、测试账号、跟随分支构建和冲突处理 | `forge-server/docs/test-plans.md` |
| 客户端服务端能力 | Manifest、条件请求、差分补丁、启动上报和协议版本控制 | `forge-server/docs/client-protocol.md` |
| 通知第一期 | 飞书群机器人通知发布健康、自动停用和应用级权限申请 | `forge-server/docs/notifications.md` |
| 公共容器构建 | 两个仓库的默认 Dockerfile 只依赖公共基础镜像和公共包源；小米构建使用独立 Dockerfile | 两个仓库的 `Dockerfile`、`Dockerfile.xiaomi` |
| 公共本地编排 | Docker Compose 启动 PostgreSQL、MinIO、Bucket 初始化、API、`gitlab_ci` Worker 和控制台；冒烟脚本验证迁移、同域代理与重启持久性 | `compose.yaml`、`deploy/compose-smoke.sh`、README |
| 公共真实 RN 示例 | 公开 Common/Feature 仓库已在公网完成 GitHub 取码、Common 依赖注入、Android/iOS 构建、Ed25519 签名、全量发布、Manifest 验签和全部文件下载校验 | `seaooo-code/forge-example-rn-common`、`seaooo-code/forge-example-rn-feature`、`deploy/verify-artifact-manifest.mjs` |
| 公共 RN 参考客户端 | 独立 Android/iOS 客户端已完成 Manifest、ETag、Ed25519 验签、全文件摘要、generation 原子切换、未确认回滚、启动上报队列和真实 Feature runtime 加载；已在公网与 iOS 模拟器验收 | `seaooo-code/forge-example-rn-client`、`docs/public-rn-example.md` |
| 公共 CI | 后端验证格式、构建、静态检查、测试、OpenAPI 快照和公共镜像；前端验证依赖、lint、类型、构建、OpenAPI 类型漂移和公共镜像；跨仓库执行 Compose 冒烟 | 两个仓库的 `.github/workflows/ci.yml` |
| 开源治理 | 核心仓库与三个 RN 示例仓库统一使用 Apache-2.0，提供贡献、安全、行为、支持策略与 Issue/PR 模板；公共镜像携带许可证，前端声明随发行物分发的字体许可 | 五个公开仓库的 `LICENSE`、`CONTRIBUTING.md`、`SECURITY.md`、`CODE_OF_CONDUCT.md`、`SUPPORT.md` 和 `.github/` |

## M1：开源发布基线

- 状态：已完成
- 责任域：项目维护者、Forge 平台
- 负责人：项目维护者
- 完成时间：2026-12-31

目标是让外部用户只依赖公共网络和公开服务，就能理解项目、验证代码并启动最小环境。

| 工作项 | 状态 | 完成标准 |
| --- | --- | --- |
| 公共快速开始 | 已完成 | 本地管理员初始化、可选 Docker Worker、HTTP 端到端脚本和真实 RN 客户端说明均可从公共仓库执行；客户端公网冒烟已进入 GitHub Actions |
| 通用文档入口 | 已完成 | README 提供项目定位、快速开始、公共部署和真实 RN 示例入口；公司内部路径与公共默认路径分开说明 |
| 项目元数据 | 已完成 | 五个公开仓库已明确地址、版本、许可证和支持渠道；核心平台固定协调版本和正式产物名称 |

完成标准：

- 全新环境不访问公司内网也能构建两个仓库。
- 公共 CI 能阻止格式、类型、测试、OpenAPI 和容器构建回归。
- 快速开始从克隆仓库到打开控制台有可重复的命令和预期结果。
- 默认文档和默认配置不要求小米、Matrix、MICR、FDS 或 KeyCenter。
- 安全问题、缺陷、功能请求和代码贡献都有明确入口。

## M2：通用自托管与扩展边界

- 状态：进行中
- 责任域：Forge 平台
- 负责人：待指定
- 计划时间：M1 完成后排期

目标是让 Forge 可以在不使用飞书和公司内部基础设施的环境中完整运行。

| 工作项 | 状态 | 目标 | 主要依据 |
| --- | --- | --- | --- |
| 身份源抽象 | 已完成（第一期） | 通用会话模块管理会话；本地账号与飞书分别作为身份源 adapter | `forge-server/docs/tenants.md` |
| 首次管理员初始化 | 已完成 | 初始化事务创建首个租户、本地管理员和 SuperAdmin 授权 | `forge-server/migrations/000023_local_auth.sql` |
| 本地管理员安全闭环 | 已完成 | 登录后修改用户名或密码、会话轮换、其他会话撤销和 CLI 应急重置 | `forge-server/docs/tenants.md` |
| 目录服务抽象 | 待启动 | 负责人搜索可选接入目录服务，未配置时允许输入用户 ID | `forge-server/docs/rn-test-env-p0-plan.md` |
| 通知适配器 | 待启动 | 核心投递流程不依赖飞书；先定义通用 Webhook 或邮件边界 | `forge-server/docs/notifications.md` |
| 公共对象存储示例 | 进行中 | 公网 R2 已完成真实上传、Manifest 和全文件下载摘要校验；Quickstart 已覆盖本地 MinIO，待在干净公共环境执行并进入 CI | 存储配置接口、`deploy/quickstart-smoke.sh`、`deploy/verify-artifact-manifest.mjs` |
| 公共代码源流程 | 进行中 | GitHub App 取码、Webhook 和手动构建已在公网实测；待补齐 GitLab 与 Webhook 自动化 | 代码源接口、`deploy/quickstart-smoke.sh` |
| 配置参考 | 待启动 | 每个环境变量有唯一说明，注明默认值、是否必填、敏感性和适用进程 | `forge-server/.env.example` |

完成标准：

- 用户可以通过选定的通用身份源完成登录和权限管理；若 M2 选择本地账号，后续 OIDC 支持单独排期。
- 飞书、FDS、Matrix 和 KeyCenter 都是可选集成，不是核心启动条件。
- 公共对象存储与 GitHub/GitLab 的最小链路进入自动化测试。
- 所有必填配置都能从公共文档找到唯一说明。

## M3：稳定发布与生产运维

- 状态：进行中
- 责任域：项目维护者、Forge 平台、基础设施
- 负责人：待指定
- 计划时间：持续推进

目标是形成可升级、可回滚、可审计的公开版本。

| 工作项 | 状态 | 完成标准 |
| --- | --- | --- |
| 版本与兼容策略 | 已完成 | 核心仓库使用协调的语义化版本，并说明 API、客户端协议、数据库迁移、配置和构建产物的兼容边界 |
| Changelog 与发布说明 | 已完成 | 两个核心仓库维护 Changelog 和逐版本发布说明，记录能力、迁移、兼容性与已知限制 |
| 公共发布产物 | 已完成 | `main` 持续发布多架构镜像；正式标签发布 API、Worker 和控制台版本镜像，迁移工具随 Server 镜像交付 |
| 供应链安全 | 待启动 | 生成 SBOM，执行依赖与镜像漏洞扫描，并对发布产物提供来源证明或签名 |
| 升级验证 | 待启动 | 从上一个支持版本升级数据库和服务的流程进入自动化测试 |
| Docker Worker 部署 | 进行中 | 已有挂载 `docker.sock` 的 worker 镜像、可选 Quickstart profile 和公共示例契约验证，只适合受信任仓库；仍需确定隔离方式，并完成真实 `dockerfile`、`adapter` 端到端和排空验证 |
| 自动伸缩 | 待决策 | 部署平台能根据队列等待时间扩缩 Worker，并验证缩容不会中断构建 |
| 公平调度与资源隔离 | 待启动 | 单个应用不能长期占满队列，构建具备明确的 CPU 和内存边界 |
| 构建接管上限 | 待启动 | 导致 Worker 崩溃的构建达到上限后停止自动接管，并给出可操作的失败原因 |
| Session Cookie | 待启动 | HTTPS 部署使用 `Secure`，本地开发行为不受影响 |
| HTTP 日志脱敏 | 待启动 | OpenTelemetry 日志不记录访问令牌、Cookie、密钥和其他敏感请求内容 |
| 发布与回滚手册 | 待启动 | 覆盖数据库迁移、前后端发布顺序、Worker 排空、故障回退和验证步骤 |

Worker 现有机制见 `forge-server/docs/worker-scaling.md`。当前公司内部部署方式见 `forge-server/docs/deployment.md` 和本仓库的 `docs/deployment.md`。

## M4：通用产品能力

- 状态：待启动
- 责任域：Forge 平台
- 负责人：待指定
- 计划时间：按社区和采用方的实际需求排序

这些能力不阻塞首个开源版本。开始实现前，需要确认通用使用场景。

| 工作项 | 状态 | 目标 | 主要依据 |
| --- | --- | --- | --- |
| 提测单第二期 | 待启动 | 清理旧定向灰度结构，并支持 Feature 基于提测单中的 Common 重新构建 | `forge-server/docs/test-plans.md` |
| GitLab OAuth | 待启动 | 用户按个人权限授权并选择仓库，不再要求手工填写访问令牌 | `forge-server/docs/rn-test-env-p0-plan.md` |
| 自动注册 Webhook | 待启动 | 连接仓库时由平台创建和维护 Webhook | `forge-server/docs/rn-test-env-p0-plan.md` |
| CI 推送产物 | 待启动 | 外部 CI 可以把已构建产物提交给 Forge，绕过平台内构建 | `forge-server/docs/rn-test-env-p0-plan.md` |
| 通知第二期 | 待启动 | 支持更多事件、投递筛选和手动重试 | `forge-server/docs/notifications.md` |
| 权限工作流第二期 | 待启动 | 审批结果通知、原生审批适配器和服务账号 | `forge-server/docs/permissions.md` |
| 发布自动化 | 待启动 | 支持定时发布、放量通知和计划模板 | `forge-server/docs/release-rollouts.md` |
| 全量不健康自动回滚 | 待决策 | 评估误回滚风险和客户端上报可信度，再决定是否提供默认关闭的策略 | `forge-server/docs/release-health.md` |
| Sourcemap 管理 | 暂缓 | 出现明确的上传、保留和错误平台集成需求后设计 | P0 范围外事项 |
| KMS 密钥托管 | 暂缓 | 生产安全要求不再允许使用应用主密钥加密签名私钥时启动 | `forge-server/docs/artifact-signing.md` |

## 客户端与采用方接入

公司客户端接入不阻塞 M1 至 M3。Forge 核心仓库负责维护稳定的客户端协议、公开示例和兼容性说明。采用方负责在自己的客户端仓库实现和验收。

| 事项 | 状态 | 定位 |
| --- | --- | --- |
| 参考客户端 | 已完成 | 独立 RN 0.85.3 Android/iOS 客户端覆盖 Manifest、ETag、验签、下载、generation 切换、回滚、启动上报和原生 runtime 加载，并保留真实公网兼容性测试 |
| 可复用客户端 SDK | 待决策 | 参考客户端先保持可读的端到端实现；出现第二个独立采用方后，再决定 npm 包、原生库和稳定接口边界 |
| 小米 RN 测试包接入 | 暂缓 | 采用方落地，不作为开源版本发布条件；需求见 `forge-server/docs/xiaomi-rn-client-requirements.md` |
| 测试构建 CI 内置包 | 暂缓 | 采用方在需要脱离原包源时实施 |
| 鸿蒙客户端与构建 | 待决策 | 确认 RN 引擎、构建命令、产物结构和三端复用方式后再排期 |
| 正式环境迁移到 Forge | 暂缓 | 采用方确认 CDN、容量、灰度和回滚方案后实施 |

公司相关的构建适配器和部署方法可以保留为公开集成案例，但必须与默认安装路径分离。现有接入方案见 `forge-server/docs/xiaomi-rn-client-integration-plan.md` 和 `forge-server/docs/xiaomi-rn-integration.md`。

## 路线图维护规则

1. 本文只记录跨仓库优先级、状态和验收边界。接口字段、领域规则和部署步骤留在所属设计文档。
2. 工作项进入实现前，必须补齐负责人、计划时间、依赖和验收方式。
3. 状态变化时，在合并实现代码的同一个变更中更新本文。
4. 新需求先判断是否属于通用核心、可选适配器或采用方实现，再归入里程碑。
5. 公司内部需求不能让默认构建、默认配置或核心领域模型依赖私有服务。
6. 已完成事项移动到“已完成基线”，不要保留重复的未完成描述。
7. 跨仓库接口变更先更新 `forge-server/docs/openapi.json`，再生成 `forge-console/src/api/openapi.ts`。
