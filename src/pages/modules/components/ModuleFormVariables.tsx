import { Lock, Plus, Variable, X } from "lucide-react";
import { useFormContext } from "react-hook-form";

import { Button } from "@/components/ui/button";
import type { RuntimeEnvironment } from "@/pages/environments";

import type { ModuleFormState } from "../types";

/** 新建模块时一起提交的构建变量，避免第一次构建就缺参数；建好后在模块的“变量”里修改。 */
export function ModuleFormVariables({
  environments,
  onAdd,
}: {
  environments: RuntimeEnvironment[];
  onAdd: () => void;
}) {
  const { setValue, watch } = useFormContext<ModuleFormState>();
  const variables = watch("buildVariables");

  return (
    <div className="space-y-1.5">
      <div className="font-medium text-sm">构建变量（选填）</div>
      {variables.length ? (
        <ul className="m-0 list-none space-y-1 p-0">
          {variables.map((variable) => (
            <li
              className="flex items-center gap-3 rounded-xl bg-card py-1 pr-1 pl-3.5 text-sm"
              key={`${variable.key}:${variable.environmentCode}`}
            >
              {variable.isSecret ? (
                <Lock aria-label="密钥" className="size-4 shrink-0" role="img" />
              ) : (
                <Variable aria-hidden="true" className="size-4 shrink-0" />
              )}
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block truncate font-mono">{variable.key}</span>
                <span className="block truncate text-muted-foreground text-xs">
                  {environments.find((item) => item.id === variable.environmentCode)?.name ??
                    "全部环境"}
                  ，{variable.isSecret ? "密钥" : variable.value || "空值"}
                </span>
              </span>
              <Button
                aria-label={`移除 ${variable.key}`}
                onClick={() =>
                  setValue(
                    "buildVariables",
                    variables.filter((item) => item !== variable),
                  )
                }
                size="icon"
                type="button"
                variant="ghost"
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-muted-foreground text-xs">
          构建时需要传地址或密钥，可以先加在这里，建好后也能改。
        </p>
      )}
      <Button className="mt-1" onClick={onAdd} type="button" variant="outline">
        <Plus />
        新增变量
      </Button>
    </div>
  );
}
