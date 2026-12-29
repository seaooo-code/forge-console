#!/usr/bin/env bash
set -euo pipefail

script_dir="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
repo_root="$(dirname -- "$script_dir")"
compose=(docker compose --project-directory "$repo_root" -f "$repo_root/compose.yaml")

fail() {
  echo "验证失败：$*" >&2
  exit 1
}

assert_contains() {
  local value="$1"
  local expected="$2"
  local description="$3"

  case "$value" in
    *"$expected"*) ;;
    *) fail "$description，响应中缺少 $expected" ;;
  esac
}

for command_name in docker curl; do
  command -v "$command_name" >/dev/null 2>&1 || fail "缺少命令 $command_name"
done

docker compose version >/dev/null 2>&1 || fail "Docker Compose 不可用"
cd "$repo_root"

echo "启动并构建 Forge 本地环境……"
"${compose[@]}" up --build --wait --wait-timeout 180 -d

console_health="$(curl -fsS http://127.0.0.1:5173/_check_domain_health)"
assert_contains "$console_health" "OK" "控制台健康检查未通过"

deep_route="$(curl -fsS http://127.0.0.1:5173/builds)"
assert_contains "$deep_route" '<div id="root">' "控制台深层路由未回退到 SPA"

api_ping="$(curl -fsS http://127.0.0.1:5173/api/v1/ping)"
assert_contains "$api_ping" 'forge-server' "控制台同域 API 代理未生效"
assert_contains "$api_ping" '"status":"ok"' "API ping 状态异常"

server_ready="$(curl -fsS http://127.0.0.1:8080/readyz)"
assert_contains "$server_ready" '"status":"ready"' "服务端就绪检查未通过"
assert_contains "$server_ready" '"postgres":"ok"' "PostgreSQL 就绪检查未通过"

migration_count="$("${compose[@]}" exec -T postgres psql -U forge -d forge -Atc 'select count(*) from schema_migrations;' | tr -d '[:space:]')"
case "$migration_count" in
  ''|*[!0-9]*) fail "无法读取数据库迁移数：$migration_count" ;;
  0) fail "数据库迁移记录为空" ;;
esac

worker_logs="$("${compose[@]}" logs --no-color forge-worker)"
assert_contains "$worker_logs" 'build modes enabled on this worker' "Worker 未完成启动"
assert_contains "$worker_logs" 'gitlab_ci' "Worker 未限制为 gitlab_ci 模式"

"${compose[@]}" run --rm --no-deps minio-init stat forge/forge-artifacts >/dev/null

echo "重启 PostgreSQL 和 MinIO，验证命名卷持久化……"
"${compose[@]}" restart postgres minio

for ((attempt = 1; attempt <= 60; attempt++)); do
  if "${compose[@]}" exec -T postgres pg_isready -U forge -d forge >/dev/null 2>&1; then
    break
  fi
  if ((attempt == 60)); then
    fail "重启后 PostgreSQL 未在 60 秒内恢复就绪"
  fi
  sleep 1
done

for ((attempt = 1; attempt <= 60; attempt++)); do
  if "${compose[@]}" run --rm --no-deps minio-ready ready forge >/dev/null 2>&1; then
    break
  fi
  if ((attempt == 60)); then
    fail "重启后 MinIO 未在 60 秒内恢复就绪"
  fi
  sleep 1
done

for ((attempt = 1; attempt <= 60; attempt++)); do
  if server_ready="$(curl -fsS http://127.0.0.1:8080/readyz 2>/dev/null)"; then
    break
  fi
  if ((attempt == 60)); then
    fail "重启后 Forge Server 未在 60 秒内恢复就绪"
  fi
  sleep 1
done

migration_count_after_restart="$("${compose[@]}" exec -T postgres psql -U forge -d forge -Atc 'select count(*) from schema_migrations;' | tr -d '[:space:]')"
if [[ "$migration_count_after_restart" != "$migration_count" ]]; then
  fail "重启前后迁移记录数不一致：$migration_count -> $migration_count_after_restart"
fi

"${compose[@]}" run --rm --no-deps minio-init stat forge/forge-artifacts >/dev/null
assert_contains "$server_ready" '"status":"ready"' "重启后服务端未恢复就绪"

echo "验证通过：控制台、API、Worker、数据库迁移和对象存储均正常，重启后数据仍然存在。"
echo "服务保持运行。停止服务：docker compose down"
echo "如需同时删除本地数据卷：docker compose down -v"
