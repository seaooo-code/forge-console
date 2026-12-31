# 版本与兼容策略

Forge Console 与 Forge Server 使用协调的语义化版本。正式版本同时在两个核心仓库创建 `vMAJOR.MINOR.PATCH` 标签，例如 `v0.1.0`。三个 RN 示例仓库独立发布，用于验证公开协议，不决定核心平台版本。

## 版本规则

- `PATCH`：兼容的缺陷修复、文档和运维调整。
- `MINOR`：向后兼容的能力增加；在 `0.x` 阶段也可能包含不兼容调整，必须写入发布说明。
- `MAJOR`：`1.0.0` 之后不兼容的接口、配置或数据契约变化。
- 已发布的 Git 标签和版本镜像不可移动或覆盖。需要修复时发布新版本。

`main` 和 `sha-<提交哈希>` 镜像用于持续集成、验证和开发部署，不是稳定版本。生产环境应使用完整版本标签。

## 发布产物

| 镜像 | 内容 | 版本关系 |
| --- | --- | --- |
| `ghcr.io/seaooo-code/forge-server:vX.Y.Z` | API、`forge-migrate`、`forge-admin`，以及只处理 GitLab CI 构建的 Worker | 与 Console 同版本 |
| `ghcr.io/seaooo-code/forge-worker:vX.Y.Z` | 带 Git、Docker CLI 和 Buildx 的 Docker Worker | 必须与 Server 同版本 |
| `ghcr.io/seaooo-code/forge-console:vX.Y.Z` | Web 控制台 | 与 Server 使用相同 `X.Y`，默认使用完全相同版本 |

所有正式镜像同时发布 `linux/amd64` 和 `linux/arm64`。迁移工具包含在 `forge-server` 镜像中，通过 `/app/forge-migrate` 执行，不单独发布镜像。

## 兼容边界

| 范围 | 规则 |
| --- | --- |
| 管理接口 | OpenAPI 快照是 Console 与 Server 的契约。同一协调版本必须使用匹配快照；兼容字段可以在补丁版本增加，删除或改变语义需要按 SemVer 升级。 |
| 客户端协议 | `protocolVersion` 独立于平台 SemVer。新增可忽略字段不升级协议；客户端必须理解的新行为才升级，并保留旧协议迁移说明。 |
| 数据库迁移 | 迁移只向前执行，没有自动 down migration。已执行的迁移文件不可修改；新增迁移必须兼容滚动发布。 |
| 配置 | 新增可选变量和兼容默认值可以进入补丁版本。新增必填变量、删除变量或改变默认行为必须在发布说明中标明。 |
| 构建产物 | `forge.json`、签名 payload 和客户端 Manifest 各自有版本字段；平台 SemVer 不能替代这些协议版本。 |

## 升级与回滚

1. 阅读两个核心仓库的 Changelog 和发布说明。
2. 备份 PostgreSQL，并确认 `FORGE_SECRET_KEY` 有独立备份。
3. 使用同一版本升级 Forge Server 和 Forge Worker，等待迁移与就绪检查通过。
4. 升级 Forge Console，执行部署后验证。
5. 应用迁移后只回滚镜像不一定安全。发布说明标记数据库不兼容时，必须同时恢复升级前备份。

当前只承诺维护最新的 `0.x` 次版本。项目达到 `1.0.0` 前，每次次版本升级都应按可能存在不兼容变化处理。

## 发布流程

1. 更新两个核心仓库的 Changelog、`docs/releases/vX.Y.Z.md` 和必要的兼容说明。
2. Console 的 `package.json` 版本必须与标签一致。
3. 两个仓库的 `main` CI 全部通过后，先创建 Server 标签，再创建 Console 同名标签。
4. 标签 CI 重新执行质量与容器验证，发布多架构版本镜像并创建 GitHub Release。
5. 验证 GHCR manifest、GitHub Release 和固定版本部署后，更新路线图状态。
