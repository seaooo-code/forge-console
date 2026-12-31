import { expect, test } from "bun:test";
import { spawn } from "node:child_process";
import { generateKeyPairSync, sign } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

const verifierPath = fileURLToPath(new URL("./verify-artifact-manifest.mjs", import.meta.url));
const artifact = Buffer.from("signed React Native bundle\n");

async function runVerifier({ downloadedArtifact = artifact } = {}) {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const rawPublicKey = publicKey.export({ format: "der", type: "spki" }).subarray(-32);
  const keyId = "0123456789abcdef";
  const sha256 = new Bun.CryptoHasher("sha256").update(artifact).digest("hex");
  const payload = Buffer.from(
    JSON.stringify({
      version: 1,
      application: "forge-example",
      moduleId: "example-feature",
      environment: "prod",
      buildRecordId: "build-1",
      buildNumber: 1,
      runtimeVersion: "rn-v1",
      commitSha: "abc123",
      signedAt: "2026-12-31T00:00:00Z",
      files: [
        {
          path: "ios/index.ios.bundle",
          sizeBytes: artifact.length,
          sha256,
        },
      ],
    }),
  );
  const signature = sign(null, payload, privateKey);
  const server = createServer((request, response) => {
    if (request.headers.authorization !== "Bearer test-token") {
      response.writeHead(401).end();
      return;
    }
    if (request.url?.startsWith("/api/v1/artifacts/applications/")) {
      response.setHeader("Content-Type", "application/json");
      response.end(
        JSON.stringify({
          protocolVersion: 1,
          application: { id: "app-1", name: "Forge Example", slug: "forge-example" },
          environment: { id: "prod", name: "Production" },
          platform: "ios",
          runtimeVersion: "rn-v1",
          modules: [
            {
              id: "example-feature",
              name: "Example Feature",
              kind: "Feature",
              source: "full",
              updateMode: "next_launch",
              releaseId: "release-1",
              buildRecordId: "build-1",
              signature: {
                algorithm: "ed25519",
                keyId,
                payload: payload.toString("base64"),
                signature: signature.toString("base64"),
              },
              files: [
                {
                  path: "index.ios.bundle",
                  url: "/files/index.ios.bundle",
                  sizeBytes: artifact.length,
                  sha256,
                },
              ],
            },
          ],
          missingModules: [],
        }),
      );
      return;
    }
    if (request.url === "/files/index.ios.bundle") {
      response.end(downloadedArtifact);
      return;
    }
    response.writeHead(404).end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  try {
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("test server did not expose a TCP port");
    }
    const child = spawn(
      process.execPath,
      [
        verifierPath,
        "--base-url",
        `http://127.0.0.1:${address.port}`,
        "--application",
        "forge-example",
        "--environment",
        "prod",
        "--platform",
        "ios",
        "--runtime-version",
        "rn-v1",
        "--expect-module",
        "example-feature",
      ],
      {
        env: {
          ...process.env,
          FORGE_ARTIFACT_TOKEN: "test-token",
          FORGE_SIGNING_KEYS: JSON.stringify({ [keyId]: rawPublicKey.toString("base64") }),
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.setEncoding("utf8").on("data", (chunk) => {
      stderr += chunk;
    });
    const [exitCode] = await once(child, "close");
    return { exitCode, stderr, stdout };
  } finally {
    server.close();
    await once(server, "close");
  }
}

test("verifies signed manifest and every artifact file", async () => {
  const result = await runVerifier();

  expect(result.stderr).toBe("");
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("验证通过：1 个模块，1 个文件");
});

test("rejects an artifact changed after its manifest was signed", async () => {
  const downloadedArtifact = Buffer.from(artifact);
  downloadedArtifact[0] ^= 1;
  const result = await runVerifier({ downloadedArtifact });

  expect(result.exitCode).toBe(1);
  expect(result.stdout).toBe("");
  expect(result.stderr).toContain("SHA-256 不匹配");
});
