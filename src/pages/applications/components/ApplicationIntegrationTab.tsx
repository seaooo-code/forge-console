import { CopyableCode } from "@/components/common/CopyableCode";
import { SectionCard } from "@/components/layout";

import type { ApplicationDetail } from "../types";

type Endpoint = ApplicationDetail["clientIntegration"]["endpoint"];

/** App 怎么来拿版本：请求地址、示例和字段说明。 */
export function ApplicationIntegrationTab({ endpoint }: { endpoint: Endpoint }) {
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2 lg:gap-4">
      <SectionCard
        description={endpoint.description || "App 启动时请求，返回每个模块该用的版本。"}
        title="请求地址"
      >
        <CopyableCode label="请求地址" value={`${endpoint.baseUrl}${endpoint.path}`} />
        <p className="mt-1.5 mb-0 text-muted-foreground text-xs">请求方法 {endpoint.method}</p>
        {endpoint.exampleUrl ? (
          <>
            <h3 className="mt-5 mb-1.5 font-medium text-sm">示例</h3>
            <CopyableCode label="示例地址" value={endpoint.exampleUrl} />
          </>
        ) : null}
      </SectionCard>
      <div className="grid gap-3 lg:gap-4">
        <FieldList fields={endpoint.requestFields} title="请求字段" />
        <FieldList fields={endpoint.responseFields} title="返回字段" />
      </div>
    </div>
  );
}

function FieldList({ fields, title }: { fields: Endpoint["requestFields"]; title: string }) {
  return (
    <SectionCard title={title}>
      <ul className="m-0 grid list-none gap-3.5 p-0 text-sm">
        {fields.map((field) => (
          <li key={field.name}>
            <div className="flex flex-wrap items-baseline gap-x-2.5">
              <code className="font-medium font-mono [overflow-wrap:anywhere]">{field.name}</code>
              <span className="text-muted-foreground text-xs">
                {field.type}，{field.required ? "必填" : "选填"}
              </span>
            </div>
            <p className="m-0 mt-0.5 text-muted-foreground">{field.description}</p>
            {field.example ? (
              <p className="m-0 text-muted-foreground text-xs [overflow-wrap:anywhere]">
                例如 <code className="font-mono">{field.example}</code>
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
