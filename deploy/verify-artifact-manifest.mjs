#!/usr/bin/env node
import { createHash, createPublicKey, verify } from "node:crypto";

const ed25519SubjectPublicKeyInfoPrefix = Buffer.from("302a300506032b6570032100", "hex");

function fail(message) {
  throw new Error(message);
}

function usage() {
  return `用法：
  FORGE_ARTIFACT_TOKEN='...' \
  FORGE_SIGNING_KEYS='{"<keyId>":"<base64 public key>"}' \
  node deploy/verify-artifact-manifest.mjs \
    --base-url https://forge.example.com \
    --application forge-example \
    --environment prod \
    --platform ios \
    --runtime-version rn-v1 \
    --expect-module example-common \
    --expect-module example-feature

访问令牌只从 FORGE_ARTIFACT_TOKEN 读取，避免出现在命令行和进程列表中。
FORGE_SIGNING_KEYS 是 keyId 到 Ed25519 原始公钥（base64）的 JSON 对象。`;
}

function readOptions(argumentsList) {
  const options = { expectedModules: [] };
  for (let index = 0; index < argumentsList.length; index += 1) {
    const name = argumentsList[index];
    if (name === "--help" || name === "-h") {
      options.help = true;
      continue;
    }
    const value = argumentsList[++index];
    if (!value || value.startsWith("--")) {
      fail(`参数 ${name} 缺少值`);
    }
    switch (name) {
      case "--base-url":
        options.baseURL = value;
        break;
      case "--application":
        options.application = value;
        break;
      case "--environment":
        options.environment = value;
        break;
      case "--platform":
        options.platform = value;
        break;
      case "--runtime-version":
        options.runtimeVersion = value;
        break;
      case "--expect-module":
        options.expectedModules.push(value);
        break;
      default:
        fail(`未知参数 ${name}`);
    }
  }
  if (options.help) {
    return options;
  }
  for (const [name, value] of Object.entries({
    "--base-url": options.baseURL,
    "--application": options.application,
    "--environment": options.environment,
    "--platform": options.platform,
    "--runtime-version": options.runtimeVersion,
  })) {
    if (!value) {
      fail(`缺少参数 ${name}`);
    }
  }
  if (!new Set(["android", "ios"]).has(options.platform)) {
    fail("--platform 只能是 android 或 ios");
  }
  try {
    options.baseURL = new URL(options.baseURL);
  } catch {
    fail("--base-url 不是有效 URL");
  }
  if (!new Set(["http:", "https:"]).has(options.baseURL.protocol)) {
    fail("--base-url 只能使用 http 或 https");
  }
  return options;
}

function readTrustedKeys(value) {
  let parsed;
  try {
    parsed = JSON.parse(value || "");
  } catch {
    fail("FORGE_SIGNING_KEYS 不是有效 JSON");
  }
  if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") {
    fail("FORGE_SIGNING_KEYS 必须是 keyId 到公钥的 JSON 对象");
  }

  const keys = new Map();
  for (const [keyId, encodedKey] of Object.entries(parsed)) {
    if (!/^[0-9a-f]{16}$/.test(keyId) || typeof encodedKey !== "string") {
      fail(`签名公钥 ${keyId} 格式不正确`);
    }
    const rawKey = Buffer.from(encodedKey, "base64");
    if (rawKey.length !== 32 || rawKey.toString("base64") !== encodedKey) {
      fail(`签名公钥 ${keyId} 必须是 base64 编码的 32 字节 Ed25519 公钥`);
    }
    keys.set(
      keyId,
      createPublicKey({
        format: "der",
        key: Buffer.concat([ed25519SubjectPublicKeyInfoPrefix, rawKey]),
        type: "spki",
      }),
    );
  }
  if (keys.size === 0) {
    fail("FORGE_SIGNING_KEYS 至少要包含一把公钥");
  }
  return keys;
}

async function request(url, token, baseOrigin) {
  const headers = { Accept: "application/json" };
  if (url.origin === baseOrigin) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(url, { headers, redirect: "error" });
  if (!response.ok) {
    fail(`请求返回 HTTP ${response.status}`);
  }
  return response;
}

function requireEqual(actual, expected, label) {
  if (actual !== expected) {
    fail(`${label} 不匹配`);
  }
}

async function verifyManifest(options, token, trustedKeys) {
  const manifestURL = new URL(
    `/api/v1/artifacts/applications/${encodeURIComponent(options.application)}/environments/${encodeURIComponent(options.environment)}/manifest`,
    options.baseURL,
  );
  manifestURL.searchParams.set("platform", options.platform);
  manifestURL.searchParams.set("runtimeVersion", options.runtimeVersion);

  const manifestResponse = await request(manifestURL, token, options.baseURL.origin);
  const manifest = await manifestResponse.json();
  requireEqual(manifest.protocolVersion, 1, "protocolVersion");
  requireEqual(manifest.application?.slug, options.application, "应用");
  requireEqual(manifest.environment?.id, options.environment, "环境");
  requireEqual(manifest.platform, options.platform, "平台");
  requireEqual(manifest.runtimeVersion, options.runtimeVersion, "runtimeVersion");
  if (!Array.isArray(manifest.modules) || manifest.modules.length === 0) {
    fail("Manifest 没有可用模块");
  }
  if (!Array.isArray(manifest.missingModules) || manifest.missingModules.length > 0) {
    fail("Manifest 存在缺失模块");
  }
  const moduleIDs = new Set(manifest.modules.map((module) => module.id));
  for (const expectedModule of options.expectedModules) {
    if (!moduleIDs.has(expectedModule)) {
      fail(`Manifest 缺少预期模块 ${expectedModule}`);
    }
  }

  let fileCount = 0;
  let byteCount = 0;
  for (const module of manifest.modules) {
    const signature = module.signature;
    if (!signature) {
      fail(`模块 ${module.id} 没有签名`);
    }
    requireEqual(signature.algorithm, "ed25519", `模块 ${module.id} 的签名算法`);
    const publicKey = trustedKeys.get(signature.keyId);
    if (!publicKey) {
      fail(`模块 ${module.id} 使用了不受信任的签名密钥 ${signature.keyId}`);
    }
    const payloadBytes = Buffer.from(signature.payload, "base64");
    const signatureBytes = Buffer.from(signature.signature, "base64");
    if (signatureBytes.length !== 64 || !verify(null, payloadBytes, publicKey, signatureBytes)) {
      fail(`模块 ${module.id} 的签名校验失败`);
    }

    let payload;
    try {
      payload = JSON.parse(payloadBytes.toString("utf8"));
    } catch {
      fail(`模块 ${module.id} 的签名内容不是有效 JSON`);
    }
    requireEqual(payload.version, 1, `模块 ${module.id} 的签名版本`);
    requireEqual(payload.application, options.application, `模块 ${module.id} 的签名应用`);
    requireEqual(payload.environment, options.environment, `模块 ${module.id} 的签名环境`);
    requireEqual(payload.moduleId, module.id, `模块 ${module.id} 的签名模块`);
    requireEqual(payload.buildRecordId, module.buildRecordId, `模块 ${module.id} 的签名构建`);
    requireEqual(
      payload.runtimeVersion,
      options.runtimeVersion,
      `模块 ${module.id} 的签名 runtimeVersion`,
    );
    if (!Array.isArray(payload.files)) {
      fail(`模块 ${module.id} 的签名没有文件清单`);
    }
    const signedFiles = new Map();
    for (const file of payload.files) {
      if (!file?.path || signedFiles.has(file.path)) {
        fail(`模块 ${module.id} 的签名文件路径重复或为空`);
      }
      signedFiles.set(file.path, file);
    }
    if (!Array.isArray(module.files) || module.files.length === 0) {
      fail(`模块 ${module.id} 没有可下载文件`);
    }

    for (const file of module.files) {
      const signedFile = signedFiles.get(`${options.platform}/${file.path}`);
      if (!signedFile) {
        fail(`模块 ${module.id} 的文件 ${file.path} 不在签名范围内`);
      }
      requireEqual(
        signedFile.sizeBytes,
        file.sizeBytes,
        `模块 ${module.id} 文件 ${file.path} 的签名大小`,
      );
      requireEqual(
        signedFile.sha256,
        file.sha256,
        `模块 ${module.id} 文件 ${file.path} 的签名摘要`,
      );
      const fileURL = new URL(file.url, options.baseURL);
      const fileResponse = await request(fileURL, token, options.baseURL.origin);
      const hash = createHash("sha256");
      let downloadedBytes = 0;
      for await (const chunk of fileResponse.body) {
        hash.update(chunk);
        downloadedBytes += chunk.length;
      }
      requireEqual(
        downloadedBytes,
        file.sizeBytes,
        `模块 ${module.id} 文件 ${file.path} 的下载大小`,
      );
      requireEqual(
        hash.digest("hex"),
        file.sha256,
        `模块 ${module.id} 文件 ${file.path} 的 SHA-256`,
      );
      fileCount += 1;
      byteCount += downloadedBytes;
    }
  }

  return { byteCount, fileCount, moduleCount: manifest.modules.length };
}

async function main() {
  const options = readOptions(process.argv.slice(2));
  if (options.help) {
    process.stdout.write(`${usage()}\n`);
    return;
  }
  const token = process.env.FORGE_ARTIFACT_TOKEN;
  if (!token) {
    fail("缺少环境变量 FORGE_ARTIFACT_TOKEN");
  }
  const trustedKeys = readTrustedKeys(process.env.FORGE_SIGNING_KEYS);
  const result = await verifyManifest(options, token, trustedKeys);
  process.stdout.write(
    `验证通过：${result.moduleCount} 个模块，${result.fileCount} 个文件，${result.byteCount} 字节\n`,
  );
}

main().catch((error) => {
  process.stderr.write(`验证失败：${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
