# Changelog

Forge Console 的公开版本变更记录在这里维护。版本号遵循[版本与兼容策略](docs/versioning.md)，发布日期使用 UTC 日期。

## [0.1.0] - 2026-12-31

### Added

- 提供应用、模块、环境、构建、发布、提测单、代码源、构建适配器、存储和租户管理界面。
- 支持本地管理员初始化、登录和账号设置，飞书作为可选身份源 adapter。
- 提供公共 Docker Compose Quickstart、真实 RN Common/Feature/客户端示例和公网兼容性验证。
- 发布 `linux/amd64`、`linux/arm64` 的 `ghcr.io/seaooo-code/forge-console:v0.1.0` 镜像。

### Compatibility

- 与 Forge Server `v0.1.0` 协调发布。
- 没有需要手工执行的前端迁移。
- 完整发布说明和已知限制见 [`docs/releases/v0.1.0.md`](docs/releases/v0.1.0.md)。
