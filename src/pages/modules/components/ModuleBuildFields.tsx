import { Controller, useFormContext } from "react-hook-form";

import { Field } from "@/components/common/Field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { RuntimeEnvironment } from "@/pages/environments";

import { buildModeLabels } from "../constants";
import type { BuildAdapter, BuildMode, ModuleFormState, ModuleRecord } from "../types";
import { parseBranchRules, validateBranchRules, validateRepositoryPath } from "../utils";
import { ModuleAdapterFields } from "./ModuleAdapterFields";

type ModuleBuildFieldsProps = {
  adapters: BuildAdapter[] | undefined;
  adaptersError: Error | null;
  environments: RuntimeEnvironment[];
  /** GitLab CI 只能用在 GitLab 代码源上。 */
  isGitLab: boolean;
  module: ModuleRecord | undefined;
};

const buildModes: BuildMode[] = ["adapter", "dockerfile", "gitlab_ci"];

export function ModuleBuildFields({
  adapters,
  adaptersError,
  environments,
  isGitLab,
  module,
}: ModuleBuildFieldsProps) {
  const {
    control,
    formState: { errors },
    register,
    watch,
  } = useFormContext<ModuleFormState>();
  const buildMode = watch("buildMode");
  const hasBranchRules = parseBranchRules(watch("autoBuildBranches")).length > 0;

  return (
    <>
      <Field error={errors.buildMode?.message} htmlFor="module-build-mode" label="构建方式">
        <Controller
          control={control}
          name="buildMode"
          rules={{
            validate: (value) =>
              value !== "gitlab_ci" || isGitLab || "GitLab CI 只能用在 GitLab 代码源上",
          }}
          render={({ field }) => (
            <Select onValueChange={field.onChange} value={field.value}>
              <SelectTrigger
                aria-invalid={errors.buildMode ? true : undefined}
                className="w-full"
                id="module-build-mode"
                ref={field.ref}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {buildModes.map((mode) => (
                  <SelectItem disabled={mode === "gitlab_ci" && !isGitLab} key={mode} value={mode}>
                    {buildModeLabels[mode]}
                    {mode === "gitlab_ci" && !isGitLab ? "（只能用在 GitLab 代码源上）" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </Field>

      {buildMode === "adapter" ? (
        <ModuleAdapterFields adapters={adapters} adaptersError={adaptersError} module={module} />
      ) : null}
      {buildMode === "dockerfile" ? (
        <Field
          error={errors.dockerfilePath?.message}
          hint="从仓库根目录算起。同一个仓库可以用不同的 Dockerfile 登记多个模块。"
          htmlFor="module-dockerfile"
          label="Dockerfile 路径"
        >
          <Input
            aria-invalid={errors.dockerfilePath ? true : undefined}
            className="font-mono"
            id="module-dockerfile"
            placeholder="Dockerfile"
            {...register("dockerfilePath", {
              required: "请填写 Dockerfile 路径",
              validate: validateRepositoryPath,
            })}
          />
        </Field>
      ) : null}
      {buildMode === "gitlab_ci" ? (
        <>
          <Field
            error={errors.ciJob?.message}
            hint="和 .gitlab-ci.yml 里产出构建产物的 job 同名"
            htmlFor="module-ci-job"
            label="CI 任务名"
          >
            <Input
              aria-invalid={errors.ciJob ? true : undefined}
              className="font-mono"
              id="module-ci-job"
              placeholder="forge_build"
              {...register("ciJob", {
                maxLength: { message: "不能超过 255 个字", value: 255 },
                validate: (value) => Boolean(value.trim()) || "请填写 CI 任务名",
              })}
            />
          </Field>
          <Field
            error={errors.ciArtifactPath?.message}
            hint="artifacts 里放产物的目录，里面要有 forge.json 和平台目录"
            htmlFor="module-ci-artifact"
            label="产物目录"
          >
            <Input
              aria-invalid={errors.ciArtifactPath ? true : undefined}
              className="font-mono"
              id="module-ci-artifact"
              placeholder="dist"
              {...register("ciArtifactPath", { validate: validateRepositoryPath })}
            />
          </Field>
          <p className="text-muted-foreground text-xs">
            构建变量会传给 pipeline，其中的密钥 GitLab 项目成员也能看到。代码源的令牌要有 api
            权限，并且至少是项目的 Developer。
          </p>
        </>
      ) : (
        <Field
          error={errors.buildContext?.message}
          hint="在仓库的哪个目录里构建，. 表示根目录"
          htmlFor="module-build-context"
          label="构建目录"
        >
          <Input
            aria-invalid={errors.buildContext ? true : undefined}
            className="font-mono"
            id="module-build-context"
            placeholder="."
            {...register("buildContext", { validate: validateRepositoryPath })}
          />
        </Field>
      )}

      <Field
        error={errors.autoBuildBranches?.message}
        hint="推送到这些分支时自动构建，多个用逗号隔开。不填就只能手动构建。"
        htmlFor="module-auto-branches"
        label="自动构建的分支（选填）"
      >
        <Input
          aria-invalid={errors.autoBuildBranches ? true : undefined}
          className="font-mono"
          id="module-auto-branches"
          placeholder="例如：main, release/*"
          {...register("autoBuildBranches", { validate: validateBranchRules })}
        />
      </Field>
      {hasBranchRules ? (
        <Field
          error={errors.autoBuildEnvironment?.message}
          htmlFor="module-auto-environment"
          label="自动构建到"
        >
          <Controller
            control={control}
            name="autoBuildEnvironment"
            rules={{ required: "请选择环境" }}
            render={({ field }) => (
              <Select onValueChange={field.onChange} value={field.value}>
                <SelectTrigger
                  aria-invalid={errors.autoBuildEnvironment ? true : undefined}
                  className="w-full"
                  id="module-auto-environment"
                  ref={field.ref}
                >
                  <SelectValue placeholder="选择环境" />
                </SelectTrigger>
                <SelectContent>
                  {environments.map((environment) => (
                    <SelectItem key={environment.id} value={environment.id}>
                      {environment.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
      ) : null}
    </>
  );
}
