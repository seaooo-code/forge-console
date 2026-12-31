import { SectionCard } from "@/components/layout";

import { buildAdapterTemplateFields, buildAdapterTemplateFunctions } from "../constants";

const codeClass = "font-mono text-foreground [overflow-wrap:anywhere]";

/** 步骤里能用的变量和函数，内容对应后端渲染器的上下文与函数白名单。 */
export function BuildAdapterTemplateGuide() {
  return (
    <div className="grid gap-3 lg:gap-4">
      <SectionCard title="能用的变量">
        <dl className="m-0 grid gap-3 text-sm">
          {buildAdapterTemplateFields.map((field) => (
            <div key={field.name}>
              <dt className={codeClass}>{field.name}</dt>
              <dd className="m-0 text-muted-foreground">{field.description}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 mb-0 text-muted-foreground text-sm">
          密钥不要写在步骤里。放到模块的构建变量，再用{" "}
          <code className={codeClass}>--mount=type=secret</code> 读取，普通变量用{" "}
          <code className={codeClass}>ARG</code> 读取。
        </p>
      </SectionCard>
      <SectionCard title="能用的函数">
        <dl className="m-0 grid gap-3 text-sm">
          {buildAdapterTemplateFunctions.map((item) => (
            <div key={item.usage}>
              <dt className={codeClass}>{item.usage}</dt>
              <dd className="m-0 text-muted-foreground">{item.description}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 mb-0 text-muted-foreground text-sm">
          用的是 Go 的 text/template 写法。不支持 define、template 和 block，range 最多嵌套 3 层。
        </p>
      </SectionCard>
    </div>
  );
}
