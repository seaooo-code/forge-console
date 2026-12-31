#!/usr/bin/env bash
# 在已安装 GitHub App 的 Forge 环境中创建公共示例，验证构建、发布、Manifest 和产物下载。
set -euo pipefail

script_dir="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
repo_root="$(dirname -- "$script_dir")"
compose=(docker compose --project-directory "$repo_root" -f "$repo_root/compose.yaml")

base_url="${FORGE_QUICKSTART_URL:-http://127.0.0.1:5173}"
tenant_id="${FORGE_QUICKSTART_TENANT_ID:-default}"
tenant_name="${FORGE_QUICKSTART_TENANT_NAME:-Quickstart}"
admin_username="${FORGE_QUICKSTART_ADMIN_USERNAME:-admin}"
admin_name="${FORGE_QUICKSTART_ADMIN_NAME:-Quickstart Admin}"
admin_email="${FORGE_QUICKSTART_ADMIN_EMAIL:-admin@example.com}"
admin_password="${FORGE_QUICKSTART_ADMIN_PASSWORD:-}"
repository_full_name="${FORGE_QUICKSTART_REPOSITORY:-seaooo-code/forge-server}"
connection_id="${FORGE_QUICKSTART_CONNECTION_ID:-}"
repository_id="${FORGE_QUICKSTART_REPOSITORY_ID:-}"
storage_id="${FORGE_QUICKSTART_STORAGE_ID:-}"
storage_name="${FORGE_QUICKSTART_STORAGE_NAME:-Quickstart MinIO}"
storage_endpoint="${FORGE_QUICKSTART_STORAGE_ENDPOINT:-http://minio:9000}"
storage_bucket="${FORGE_QUICKSTART_STORAGE_BUCKET:-forge-artifacts}"
storage_region="${FORGE_QUICKSTART_STORAGE_REGION:-us-east-1}"
storage_public_base_url="${FORGE_QUICKSTART_STORAGE_PUBLIC_BASE_URL:-}"
storage_force_path_style="${FORGE_QUICKSTART_STORAGE_FORCE_PATH_STYLE:-true}"
storage_access_key_id="${FORGE_QUICKSTART_STORAGE_ACCESS_KEY_ID:-forge}"
storage_secret_access_key="${FORGE_QUICKSTART_STORAGE_SECRET_ACCESS_KEY:-forge-local-minio}"
start_compose="${FORGE_QUICKSTART_START_COMPOSE:-true}"

work_dir="$(mktemp -d)"
cookie_jar="$work_dir/cookies"
response_file="$work_dir/response"
access_token_id=""

cleanup() {
  if [[ -n "$access_token_id" ]]; then
    curl --silent --request DELETE --cookie "$cookie_jar" \
      "$base_url/api/v1/artifact-access-tokens/$access_token_id" >/dev/null || true
  fi
  rm -rf "$work_dir"
}
trap cleanup EXIT

fail() {
  echo "Quickstart 验证失败：$*" >&2
  exit 1
}

usage() {
  cat <<'USAGE'
用法：
  FORGE_QUICKSTART_APPLY=1 ./deploy/quickstart-smoke.sh

脚本会创建 Quickstart 存储、环境、应用、签名密钥、Common/Feature 构建和发布，
再用临时访问令牌验证签名 Manifest 与全部文件；验证结束会删除临时令牌。
默认连接 http://127.0.0.1:5173，并用 quickstart profile 启动 Docker Worker。

首次运行前，需要在控制台「代码源」中创建并安装 GitHub App，授权 seaooo-code/forge-server。
有多个 GitHub 连接时设置 FORGE_QUICKSTART_CONNECTION_ID；也可以设置
FORGE_QUICKSTART_REPOSITORY_ID 跳过仓库搜索。连接已有环境时设置：

  FORGE_QUICKSTART_START_COMPOSE=false
  FORGE_QUICKSTART_URL=https://forge.example.com
  FORGE_QUICKSTART_TENANT_ID=default
  FORGE_QUICKSTART_ADMIN_USERNAME=admin
  FORGE_QUICKSTART_ADMIN_PASSWORD='...'

默认创建或复用名为 Quickstart MinIO 的本地存储。远程环境可以设置
FORGE_QUICKSTART_STORAGE_ID 复用已有存储，或用以下变量创建 S3 兼容存储：

  FORGE_QUICKSTART_STORAGE_NAME
  FORGE_QUICKSTART_STORAGE_ENDPOINT
  FORGE_QUICKSTART_STORAGE_BUCKET
  FORGE_QUICKSTART_STORAGE_REGION
  FORGE_QUICKSTART_STORAGE_PUBLIC_BASE_URL
  FORGE_QUICKSTART_STORAGE_FORCE_PATH_STYLE
  FORGE_QUICKSTART_STORAGE_ACCESS_KEY_ID
  FORGE_QUICKSTART_STORAGE_SECRET_ACCESS_KEY

脚本只会在 FORGE_QUICKSTART_APPLY=1 时写入数据。
存储、环境、应用、模块和 active 签名密钥会复用；每次执行仍会新建构建和发布。
USAGE
}

if [[ "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
  usage
  exit 0
fi
if [[ $# -ne 0 ]]; then
  usage >&2
  exit 2
fi
if [[ "${FORGE_QUICKSTART_APPLY:-}" != "1" ]]; then
  fail "该脚本会创建持久化数据；确认目标后设置 FORGE_QUICKSTART_APPLY=1"
fi
if [[ -z "$admin_password" ]]; then
  fail "请设置 FORGE_QUICKSTART_ADMIN_PASSWORD；首次初始化时也会用它创建本地管理员"
fi
if [[ "$storage_force_path_style" != "true" && "$storage_force_path_style" != "false" ]]; then
  fail "FORGE_QUICKSTART_STORAGE_FORCE_PATH_STYLE 只能是 true 或 false"
fi

for command_name in bun curl jq; do
  command -v "$command_name" >/dev/null 2>&1 || fail "缺少命令 $command_name"
done
if [[ "$start_compose" == "true" ]]; then
  command -v docker >/dev/null 2>&1 || fail "缺少命令 docker"
  docker compose version >/dev/null 2>&1 || fail "Docker Compose 不可用"
  echo "启动 Forge 与可执行 Docker 构建的 Quickstart Worker……"
  "${compose[@]}" --profile quickstart up --build --wait --wait-timeout 240 -d
elif [[ "$start_compose" != "false" ]]; then
  fail "FORGE_QUICKSTART_START_COMPOSE 只能是 true 或 false"
fi

api_request() {
  local method="$1"
  local path="$2"
  local payload="${3:-}"
  local http_code
  local curl_args=(
    --silent --show-error
    --request "$method"
    --cookie "$cookie_jar"
    --cookie-jar "$cookie_jar"
    --header 'Accept: application/json'
    --output "$response_file"
    --write-out '%{http_code}'
  )
  if [[ -n "$payload" ]]; then
    curl_args+=(--header 'Content-Type: application/json' --data "$payload")
  fi

  http_code="$(curl "${curl_args[@]}" "$base_url/api/v1$path")" || fail "请求 $method $path 失败"
  if [[ ! "$http_code" =~ ^2 ]]; then
    echo "请求 $method $path 返回 HTTP $http_code" >&2
    cat "$response_file" >&2
    echo >&2
    exit 1
  fi
  cat "$response_file"
}

urlencode() {
  jq -nr --arg value "$1" '$value | @uri'
}

setup_status="$(api_request GET /setup/status)"
if [[ "$(jq -r '.setupRequired' <<<"$setup_status")" == "true" ]]; then
  setup_token="${FORGE_QUICKSTART_SETUP_TOKEN:-}"
  if [[ -z "$setup_token" && "$start_compose" == "true" ]]; then
    setup_token="$(
      "${compose[@]}" logs --no-color --no-log-prefix forge-server \
        | jq -Rr 'fromjson? | select(.msg | contains("platform not initialized")) | .setupToken // empty' \
        | tail -n 1
    )"
  fi
  [[ -n "$setup_token" ]] || fail "平台尚未初始化，请设置 FORGE_QUICKSTART_SETUP_TOKEN"
  setup_payload="$(jq -n \
    --arg token "$setup_token" \
    --arg id "$tenant_id" \
    --arg name "$tenant_name" \
    --arg adminUsername "$admin_username" \
    --arg adminName "$admin_name" \
    --arg adminEmail "$admin_email" \
    --arg adminPassword "$admin_password" \
    '{token:$token,id:$id,name:$name,adminUsername:$adminUsername,adminName:$adminName,adminEmail:$adminEmail,adminPassword:$adminPassword}')"
  api_request POST /setup/tenant "$setup_payload" >/dev/null
  echo "已创建本地 Quickstart 管理员。"
fi

login_payload="$(jq -n \
  --arg tenantId "$tenant_id" \
  --arg username "$admin_username" \
  --arg password "$admin_password" \
  '{tenantId:$tenantId,username:$username,password:$password}')"
session="$(api_request POST /auth/local/login "$login_payload")"
owner_user_id="$(jq -er '.user.id' <<<"$session")"

connections="$(api_request GET '/code-source-connections?provider=github&status=active')"
if [[ -z "$connection_id" ]]; then
  connection_count="$(jq '.connections | length' <<<"$connections")"
  if [[ "$connection_count" -ne 1 ]]; then
    fail "需要且只能自动选择一个 GitHub 连接，当前为 $connection_count 个；请打开 $base_url/code-sources 完成安装，或设置 FORGE_QUICKSTART_CONNECTION_ID"
  fi
  connection_id="$(jq -er '.connections[0].id' <<<"$connections")"
elif ! jq -e --arg id "$connection_id" '.connections[] | select(.id == $id)' <<<"$connections" >/dev/null; then
  fail "没有找到生效中的 GitHub 连接 $connection_id"
fi

if [[ -z "$repository_id" ]]; then
  repositories="$(api_request GET "/code-source-connections/$connection_id/repositories?query=$(urlencode "$repository_full_name")&page=1&pageSize=100")"
  repository_count="$(jq --arg name "$repository_full_name" '[.repositories[] | select(.fullName == $name)] | length' <<<"$repositories")"
  [[ "$repository_count" -eq 1 ]] || fail "GitHub App 没有找到唯一仓库 $repository_full_name，请检查安装授权"
  repository_id="$(jq -er --arg name "$repository_full_name" '.repositories[] | select(.fullName == $name) | .externalRepositoryId' <<<"$repositories")"
  default_branch="$(jq -er --arg name "$repository_full_name" '.repositories[] | select(.fullName == $name) | .defaultBranch' <<<"$repositories")"
else
  default_branch="${FORGE_QUICKSTART_BRANCH:-main}"
  api_request GET "/code-source-connections/$connection_id/repositories?query=$(urlencode "$repository_full_name")&page=1&pageSize=100" >/dev/null
fi
default_branch="${FORGE_QUICKSTART_BRANCH:-$default_branch}"

storages="$(api_request GET '/storage/configurations?page=1&pageSize=100')"
if [[ -n "$storage_id" ]]; then
  jq -e --arg id "$storage_id" '.configurations[] | select(.id == $id)' <<<"$storages" >/dev/null \
    || fail "没有找到存储配置 $storage_id"
else
  storage_id="$(jq -r --arg name "$storage_name" '.configurations[] | select(.name == $name) | .id' <<<"$storages" | head -n 1)"
fi
if [[ -z "$storage_id" ]]; then
  storage_payload="$(jq -n \
    --arg name "$storage_name" \
    --arg ownerUserId "$owner_user_id" \
    --arg bucket "$storage_bucket" \
    --arg endpoint "$storage_endpoint" \
    --arg region "$storage_region" \
    --arg publicBaseUrl "$storage_public_base_url" \
    --arg accessKeyId "$storage_access_key_id" \
    --arg secretAccessKey "$storage_secret_access_key" \
    --argjson forcePathStyle "$storage_force_path_style" \
    '{name:$name,adapter:"S3",bucket:$bucket,endpoint:$endpoint,region:$region,ownerUserId:$ownerUserId,publicBaseUrl:$publicBaseUrl,forcePathStyle:$forcePathStyle,accessKeyId:$accessKeyId,secretAccessKey:$secretAccessKey,status:"healthy"}')"
  storage="$(api_request POST /storage/configurations "$storage_payload")"
  storage_id="$(jq -er '.configuration.id' <<<"$storage")"
fi

environment_code='quickstart'
environments="$(api_request GET /environments)"
if jq -e --arg code "$environment_code" '.environments[] | select(.id == $code)' <<<"$environments" >/dev/null; then
  jq -e --arg code "$environment_code" --arg storageId "$storage_id" \
    '.environments[] | select(.id == $code and .storageConfigurationId == $storageId)' <<<"$environments" >/dev/null \
    || fail "环境 $environment_code 已存在，但没有绑定预期存储 $storage_id"
else
  environment_payload="$(jq -n \
    --arg code "$environment_code" \
    --arg storageConfigurationId "$storage_id" \
    '{code:$code,name:"Quickstart",status:"healthy",tone:"sky",description:"公共 Quickstart 环境",protected:false,allowTestPlans:false,defaultUpdateMode:"next_launch",storageConfigurationId:$storageConfigurationId}')"
  api_request POST /environments "$environment_payload" >/dev/null
fi

application_slug='forge-quickstart'
applications="$(api_request GET '/applications?page=1&pageSize=100')"
application_id="$(jq -r --arg slug "$application_slug" '.applications[] | select(.slug == $slug) | .id' <<<"$applications" | head -n 1)"
if [[ -z "$application_id" ]]; then
  application_payload="$(jq -n \
    --arg slug "$application_slug" \
    --arg ownerUserId "$owner_user_id" \
    --arg environment "$environment_code" \
    '{slug:$slug,name:"Forge Quickstart",platform:"iOS",ownerUserId:$ownerUserId,description:"公共 Common/Feature 交付示例",status:"running",environments:[{environment:$environment}]}')"
  application="$(api_request POST /applications "$application_payload")"
  application_id="$(jq -er '.application.id' <<<"$application")"
else
  application="$(api_request GET "/applications/$application_slug")"
  jq -e --arg environment "$environment_code" \
    '.detail.environments[] | select(.environment == $environment)' <<<"$application" >/dev/null \
    || fail "应用 $application_slug 已存在，但没有绑定环境 $environment_code"
fi

signing="$(api_request GET "/applications/$application_slug/signing")"
signing_key_id="$(jq -r '.keys[] | select(.status == "active") | .keyId' <<<"$signing" | head -n 1)"
if [[ -z "$signing_key_id" ]]; then
  signing_key="$(api_request POST "/applications/$application_slug/signing/keys" '{}')"
  signing_key_id="$(jq -er '.keyId' <<<"$signing_key")"
  signing_public_key="$(jq -er '.publicKey' <<<"$signing_key")"
else
  signing_public_key="$(jq -er --arg keyId "$signing_key_id" '.keys[] | select(.keyId == $keyId) | .publicKey' <<<"$signing")"
fi

modules="$(api_request GET '/modules?page=1&pageSize=100')"
ensure_module() {
  local module_id="$1"
  local kind="$2"
  local common_module_id="$3"
  local name="$4"
  local example_dir="$5"

  if jq -e --arg id "$module_id" '.modules[] | select(.id == $id)' <<<"$modules" >/dev/null; then
    jq -e \
      --arg id "$module_id" \
      --arg applicationId "$application_id" \
      --arg kind "$kind" \
      --arg commonModuleId "$common_module_id" \
      --arg connectionId "$connection_id" \
      --arg repositoryId "$repository_id" \
      --arg dockerfilePath "examples/quickstart/$example_dir/Dockerfile" \
      --arg buildContext "examples/quickstart/$example_dir" \
      '.modules[] | select(
        .id == $id and
        .applicationId == $applicationId and
        .kind == $kind and
        .commonModuleId == $commonModuleId and
        .codeSourceConnectionId == $connectionId and
        .repositoryId == $repositoryId and
        .buildConfig.buildMode == "dockerfile" and
        .buildConfig.dockerfilePath == $dockerfilePath and
        .buildConfig.buildContext == $buildContext
      )' <<<"$modules" >/dev/null \
      || fail "模块 $module_id 已存在，但配置与公共 Quickstart 不一致"
    return
  fi
  module_payload="$(jq -n \
    --arg id "$module_id" \
    --arg name "$name" \
    --arg kind "$kind" \
    --arg applicationId "$application_id" \
    --arg commonModuleId "$common_module_id" \
    --arg ownerUserId "$owner_user_id" \
    --arg connectionId "$connection_id" \
    --arg externalRepositoryId "$repository_id" \
    --arg dockerfilePath "examples/quickstart/$example_dir/Dockerfile" \
    --arg buildContext "examples/quickstart/$example_dir" \
    '{id:$id,name:$name,kind:$kind,applicationId:$applicationId,commonModuleId:$commonModuleId,ownerUserId:$ownerUserId,repository:{connectionId:$connectionId,externalRepositoryId:$externalRepositoryId},buildConfig:{buildMode:"dockerfile",dockerfilePath:$dockerfilePath,buildContext:$buildContext,buildAdapterId:"",buildAdapterParams:{},autoBuildBranches:[],autoBuildEnvironment:"",ciJob:"",ciArtifactPath:""},buildVariables:[]}')"
  api_request POST /modules "$module_payload" >/dev/null
}

ensure_module quickstart-common Common '' 'Quickstart Common' common
modules="$(api_request GET '/modules?page=1&pageSize=100')"
ensure_module quickstart-feature Feature quickstart-common 'Quickstart Feature' feature

wait_for_build() {
  local build_id="$1"
  local module_name="$2"
  local build status error_message

  for ((attempt = 1; attempt <= 120; attempt++)); do
    build="$(api_request GET "/builds/$build_id")"
    status="$(jq -r '.build.status' <<<"$build")"
    case "$status" in
      succeeded)
        echo "$build"
        return
        ;;
      failed|canceled)
        error_message="$(jq -r '.build.errorMessage // empty' <<<"$build")"
        fail "$module_name 构建状态为 $status：$error_message"
        ;;
    esac
    sleep 2
  done
  fail "等待 $module_name 构建完成超时"
}

build_and_release() {
  local module_id="$1"
  local build_payload build build_id completed release_payload
  build_payload="$(jq -n --arg moduleId "$module_id" --arg environment "$environment_code" --arg branch "$default_branch" '{moduleId:$moduleId,environment:$environment,branch:$branch}')"
  build="$(api_request POST /builds "$build_payload")"
  build_id="$(jq -er '.build.id' <<<"$build")"
  completed="$(wait_for_build "$build_id" "$module_id")"
  jq -e --arg signingKeyId "$signing_key_id" \
    '.build.runtimeVersion == "quickstart-v1" and (.build.platforms | index("ios") != null) and .build.signingKeyId == $signingKeyId' \
    <<<"$completed" >/dev/null \
    || fail "$module_id 构建产物不符合 Quickstart 契约"
  release_payload="$(jq -n --arg buildRecordId "$build_id" '{buildRecordId:$buildRecordId,channel:"",releaseType:"full",grayStrategy:"",grayPercentage:0,updateMode:"next_launch",description:"Quickstart 自动发布"}')"
  api_request POST /releases "$release_payload" >/dev/null
}

echo "构建并发布 Quickstart Common……"
build_and_release quickstart-common
echo "构建并发布 Quickstart Feature……"
build_and_release quickstart-feature

signing="$(api_request PATCH "/applications/$application_slug/signing" '{"requireSignedReleases":true}')"
jq -e '.requireSignedReleases == true' <<<"$signing" >/dev/null \
  || fail "没有成功开启只允许发布已签名构建"

token="$(api_request POST /artifact-access-tokens/generate '{}')"
plain_token="$(jq -er '.plainToken' <<<"$token")"
token_name="Quickstart $(date -u +%Y%m%dT%H%M%SZ)"
token_payload="$(jq -n --arg name "$token_name" --arg token "$plain_token" '{name:$name,token:$token,expiresAt:""}')"
created_token="$(api_request POST /artifact-access-tokens "$token_payload")"
access_token_id="$(jq -er '.token.id' <<<"$created_token")"
signing_keys="$(jq -cn --arg keyId "$signing_key_id" --arg publicKey "$signing_public_key" '{($keyId):$publicKey}')"

FORGE_ARTIFACT_TOKEN="$plain_token" FORGE_SIGNING_KEYS="$signing_keys" \
  bun "$repo_root/deploy/verify-artifact-manifest.mjs" \
    --base-url "$base_url" \
    --application "$application_slug" \
    --environment "$environment_code" \
    --platform ios \
    --runtime-version quickstart-v1 \
    --expect-module quickstart-common \
    --expect-module quickstart-feature

echo "验证通过：初始化、MinIO、GitHub 代码源、签名构建、依赖注入、发布、Manifest 验签和下载校验均正常。"
echo "控制台：$base_url/apps/$application_slug"
