import { Alert } from "@/components/ui/alert";
import type { BuildAdapterRenderPreview } from "@/types/build-adapters";

import { CopyableCode } from "./CopyableCode";

/** 适配器预览的结果：生成的 Dockerfile 和辅助文件，或者带行号的错误。适配器和模块表单共用。 */
export function BuildAdapterRenderResult({ result }: { result: BuildAdapterRenderPreview }) {
  if (!result.ok) {
    const { error } = result;
    const location = error?.template
      ? `${error.template}${error.line > 0 ? ` 第 ${error.line} 行` : ""}：`
      : "";
    return (
      <Alert variant="danger">
        <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">
          没有生成成功。{location}
          {error?.message || "没有说明原因"}
        </span>
      </Alert>
    );
  }

  const files = [
    ["Dockerfile", result.dockerfile],
    ...Object.entries(result.files)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([path, content]) => [`.forge/${path}`, content]),
  ];

  return (
    <div className="space-y-4 text-sm">
      {files.map(([path, content]) => (
        <div className="space-y-1.5" key={path}>
          <h3 className="font-medium font-mono">{path}</h3>
          <CopyableCode
            className="max-h-96 overflow-y-auto bg-card"
            label={path}
            multiline
            value={content || " "}
          />
        </div>
      ))}
      <p className="font-mono text-muted-foreground text-xs [overflow-wrap:anywhere]">
        Dockerfile sha256：{result.dockerfileSha256}
      </p>
    </div>
  );
}
