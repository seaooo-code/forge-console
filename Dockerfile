# Forge Console 公共镜像：Bun 构建静态文件，Nginx 托管。部署说明见 docs/deployment.md。
# 默认构建只依赖 Docker Hub 和 npm 公共仓库；小米内部构建使用 Dockerfile.xiaomi。

ARG BUN_IMAGE=oven/bun:1.4.3
ARG RUNTIME_IMAGE=nginx:1.29-alpine

FROM ${BUN_IMAGE} AS build
WORKDIR /build
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
# 接口地址在构建时写入产物。默认 "/" 表示与后端同域，由负载均衡把 /api 转发给 forge-server；
# 前后端不同域时传入完整地址，例如 --build-arg VITE_API_BASE_URL=https://forge-api.example.com。
ARG VITE_API_BASE_URL=/
RUN VITE_API_BASE_URL="${VITE_API_BASE_URL}" bun run build

FROM ${RUNTIME_IMAGE}
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/nginx.routes.conf /etc/nginx/forge-routes.conf
COPY --from=build /build/dist/ /usr/share/nginx/forge-console/
COPY LICENSE /usr/share/nginx/forge-console/licenses/LICENSE.txt
COPY THIRD_PARTY_NOTICES.md /usr/share/nginx/forge-console/licenses/THIRD_PARTY_NOTICES.md
RUN nginx -t
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
