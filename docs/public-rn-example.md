# 公共 React Native 示例闭环

本文说明如何用公开仓库验证 Forge 从代码源、构建、签名、发布到 Android/iOS 客户端加载的完整链路。默认实现只依赖公共网络、GitHub、npm 和标准 Docker。

## 仓库与职责

| 仓库 | 职责 |
| --- | --- |
| [`forge-server`](https://github.com/seaooo-code/forge-server) | API、Worker、构建、发布与客户端协议 |
| [`forge-console`](https://github.com/seaooo-code/forge-console) | 管理控制台、Compose 与验收脚本 |
| [`forge-example-rn-common`](https://github.com/seaooo-code/forge-example-rn-common) | 可公开构建的 RN Common 模块 |
| [`forge-example-rn-feature`](https://github.com/seaooo-code/forge-example-rn-feature) | 依赖 Common 的 RN Feature 模块 |
| [`forge-example-rn-client`](https://github.com/seaooo-code/forge-example-rn-client) | 下载、验签、切换、运行和上报的 Android/iOS 参考客户端 |

三个示例仓库统一使用 React Native `0.85.3`、runtimeVersion `rn-0.85.3` 和 Apache-2.0。Common 提供 `commonApi: 1`，Feature 要求 `commonApi: 1`。

## 使用公共演示环境

参考客户端已内置以下非敏感配置：

| 配置 | 值 |
| --- | --- |
| Forge URL | `https://forge.seaooo.com` |
| 应用 | `forge-rn-example` |
| 环境 | `prod` |
| Runtime | `rn-0.85.3` |
| Feature 组件 | `ForgeFeatureExample` |
| 协议上限 | `v1` |

访问令牌不会进入仓库或构建配置。维护者在控制台「访问令牌」中为演示应用创建令牌后，可以在客户端 Connection 卡片中输入。客户端把令牌保存在应用本地存储。

```bash
git clone https://github.com/seaooo-code/forge-example-rn-client.git
cd forge-example-rn-client
npm ci

# Android
npm run android

# 或 iOS
cd ios && bundle install && bundle exec pod install && cd ..
npm run ios
```

输入令牌后选择 `Check for update`。`next_launch` 发布会先进入 pending generation，在下一次冷启动时激活；也可以选择 `Activate pending and run` 做人工验收。Feature 根视图首次渲染后，客户端确认 generation 并发送 `launched` 上报。

预期结果：

1. Manifest 返回同一代 Common 和 Feature。
2. 客户端验证 Ed25519 签名上下文、每个文件的大小与 SHA-256。
3. Feature 在独立原生 React Native runtime 中渲染。
4. generation 进入 `activeConfirmed: true`，上报队列最终清空。

## 在自己的 Forge 中复现

### 1. 启动平台

把前后端放在同一父目录后启动 Compose：

```bash
mkdir forge && cd forge
git clone https://github.com/seaooo-code/forge-server.git
git clone https://github.com/seaooo-code/forge-console.git
cd forge-console
docker compose up --build --wait -d
```

从 `docker compose logs forge-server` 获取首次初始化 token，在控制台创建本地管理员。然后在「代码源」创建并安装 GitHub App，至少授权 Common 和 Feature 两个示例仓库。

### 2. 创建交付资源

在控制台依次完成：

1. 创建 S3 兼容存储；本地 Compose 可以直接使用已启动的 MinIO。
2. 创建环境并绑定存储。
3. 创建应用，slug 由客户端 Manifest 路径使用。
4. 为应用创建 active Ed25519 签名密钥，并开启「只允许发布已签名构建」。
5. 创建 Common 模块，仓库使用 `forge-example-rn-common`，构建方式使用仓库根目录 `Dockerfile`。
6. 创建 Feature 模块，仓库使用 `forge-example-rn-feature`，选择上一步的 Common 模块，构建方式同样使用根目录 `Dockerfile`。
7. 先构建并全量发布 Common，再构建并全量发布 Feature。两个模块都应产出 `rn-0.85.3` 的 Android 和 iOS 文件。
8. 创建客户端访问令牌。

两个仓库 README 记录了完整产物接口和本地构建命令。Forge 会把已发布的 Common 依赖注入 Feature 构建的 `.forge/deps/common/rn-0.85.3/<platform>/`。

### 3. 配置参考客户端

客户端界面可以修改 Forge URL、应用、环境和访问令牌。签名公钥属于应用信任根，默认不允许在运行时修改；自托管环境需要把控制台显示的 key ID 和 32 字节 Ed25519 公钥 base64 写入 `src/forge/config.ts` 后重新构建客户端。

```ts
export const FORGE_SIGNING_KEY_ID = '<key-id>';
export const FORGE_SIGNING_PUBLIC_KEY = '<base64-public-key>';
```

不要把访问令牌、签名私钥、对象存储密钥或管理员凭据写进代码。

## 自动验收

参考客户端 CI 在 Linux 上执行 lint、类型检查和单元测试，编译 Android debug app，并在 macOS 上编译 iOS simulator app。`main` push、手动触发和每日计划任务还会通过 `ForgeUpdateClient` 自身对公网环境执行只读验收。

维护者把公网演示令牌配置为客户端仓库的 Actions Secret：

```bash
gh secret set FORGE_PUBLIC_ARTIFACT_TOKEN \
  --repo seaooo-code/forge-example-rn-client
```

本地可以运行同一检查：

```bash
cd forge-example-rn-client
read -rsp 'Forge 访问令牌：' FORGE_PUBLIC_ARTIFACT_TOKEN && echo
export FORGE_PUBLIC_ARTIFACT_TOKEN
npm run test:public
unset FORGE_PUBLIC_ARTIFACT_TOKEN
```

该测试只发送 GET 请求，验证在线 Manifest、Ed25519 签名、Common/Feature 选择、所有文件的大小与 SHA-256，以及第二次请求的 ETag 行为，不发送启动上报，也不修改平台数据。

平台自身的最小 Compose、GitHub 取码、Docker 构建、发布和 Manifest 验收继续由 [`deploy/quickstart-smoke.sh`](../deploy/quickstart-smoke.sh) 负责。两条检查分别覆盖平台交付链路和真实客户端实现。
