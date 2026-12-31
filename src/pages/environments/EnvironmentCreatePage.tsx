import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { fetchAllStorageConfigurationsSnapshot } from "@/api/storage-configurations";
import { Drawer, DrawerBody, DrawerFooter, DrawerHeader } from "@/components/common/Drawer";
import { FormSectionField, FormSectionHeader } from "@/components/common/FormSectionHeader";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateModeOptions } from "@/constants";
import { usePermission } from "@/hooks/use-permission";
import type { StorageConfigRecord } from "@/types/storage";

import {
  environmentEditQueryKey,
  environmentStorageOptionsQueryKey,
  environmentsSnapshotQueryKey,
} from "./api/environment-query-keys";
import {
  createEnvironment,
  fetchEnvironmentDetailSnapshot,
  updateEnvironment,
} from "./api/environments-snapshot";
import { EnvironmentIconPicker, EnvironmentTonePicker } from "./components/EnvironmentVisualPicker";
import { defaultForm } from "./constants";
import type { EnvironmentFormState, EnvironmentMutationInput, RuntimeEnvironment } from "./types";

type EnvironmentCreatePageProps = {
  environmentId?: string;
  mode?: "create" | "edit";
  onBack: () => void;
  /** 没有存储配置时，引导去创建存储。 */
  onCreateStorage?: () => void;
  onSaved?: (environmentId: string) => void;
};

export function EnvironmentCreatePage({
  environmentId,
  mode = "create",
  onBack,
  onCreateStorage,
  onSaved,
}: EnvironmentCreatePageProps) {
  const queryClient = useQueryClient();
  const canManageStorage = usePermission().can("storage:manage");
  const isEditMode = mode === "edit";
  const editEnvironmentId = isEditMode ? environmentId : undefined;
  const storageOptionsScope = editEnvironmentId ? editEnvironmentId : "new";
  const { data: environmentSnapshot, isFetching: isEnvironmentFetching } = useQuery({
    queryFn: editEnvironmentId
      ? () => fetchEnvironmentDetailSnapshot(editEnvironmentId)
      : skipToken,
    queryKey: environmentEditQueryKey(editEnvironmentId),
  });
  const { data: storageSnapshot, isFetching: isStorageFetching } = useQuery({
    queryFn: fetchAllStorageConfigurationsSnapshot,
    queryKey: environmentStorageOptionsQueryKey(storageOptionsScope),
  });
  const environment = editEnvironmentId
    ? environmentSnapshot?.details[editEnvironmentId]
    : undefined;
  const storageConfigurations = useMemo(
    () => storageSnapshot?.configurations ?? [],
    [storageSnapshot?.configurations],
  );
  const initialForm = useMemo(
    () => buildInitialForm(isEditMode ? environment : undefined),
    [environment, isEditMode],
  );
  const {
    control,
    formState: { isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<EnvironmentFormState>({
    defaultValues: initialForm,
  });
  const [formError, setFormError] = useState("");

  useEffect(() => {
    reset(initialForm);
    setFormError("");
  }, [initialForm, reset]);

  const isLoading =
    (isEditMode && isEnvironmentFetching && !environment) ||
    (isStorageFetching && !storageSnapshot);
  if (isLoading || (isEditMode && !environment)) {
    return (
      <>
        <DrawerHeader title={isEditMode ? "编辑环境" : "新建环境"} onClose={onBack} />
        <DrawerBody>
          {isLoading ? (
            <div className="h-64 animate-pulse rounded-xl bg-muted" />
          ) : (
            <p className="m-0 text-muted-foreground text-sm">
              没有找到这个环境，它可能已被删除或路径无效。
            </p>
          )}
        </DrawerBody>
      </>
    );
  }

  const title = isEditMode ? "编辑环境" : "新建环境";
  const description = isEditMode
    ? "维护运行环境的展示信息和存储配置关联"
    : "创建运行环境，并绑定一个对象存储配置作为 Bundle 分发入口";

  const handleFormSubmit = async (form: EnvironmentFormState) => {
    const input = buildEnvironmentInput(form, isEditMode ? environment : undefined);
    const validationError = validateEnvironmentInput(input, storageConfigurations);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setFormError("");

    try {
      if (isEditMode && !environmentId) {
        setFormError("环境路径无效");
        return;
      }

      const savedEnvironment = isEditMode
        ? await updateExistingEnvironment(environmentId, input)
        : await createEnvironment(input);
      await queryClient.invalidateQueries({ queryKey: environmentsSnapshotQueryKey });
      onSaved?.(savedEnvironment.id);
    } catch (_error) {
      setFormError(isEditMode ? "保存环境失败，请稍后重试" : "创建环境失败，请稍后重试");
    }
  };

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(handleFormSubmit)}>
      <DrawerHeader title={title} description={description} onClose={onBack} />
      <DrawerBody className="space-y-5">
        {formError ? <Alert variant="danger">{formError}</Alert> : null}

        <Card className="rounded-lg bg-card p-0">
          <FormSectionHeader title="基础信息" description="定义环境唯一标识、名称和视觉标识" />
          <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
            <FormSectionField label="环境 ID" required>
              <Input
                readOnly={isEditMode}
                className={isEditMode ? "bg-muted text-muted-foreground" : undefined}
                placeholder="例如：qa"
                {...register("code")}
              />
            </FormSectionField>
            <FormSectionField label="环境名称" required>
              <Input placeholder="例如：QA 环境" {...register("name")} />
            </FormSectionField>
            <div className="sm:col-span-2">
              <FormSectionField label="环境图标">
                <Controller
                  control={control}
                  name="icon"
                  render={({ field }) => (
                    <EnvironmentIconPicker value={field.value} onChange={field.onChange} />
                  )}
                />
              </FormSectionField>
            </div>
            <div className="sm:col-span-2">
              <FormSectionField label="环境颜色">
                <Controller
                  control={control}
                  name="tone"
                  render={({ field }) => (
                    <EnvironmentTonePicker value={field.value} onChange={field.onChange} />
                  )}
                />
              </FormSectionField>
            </div>
          </div>
        </Card>

        <Card className="rounded-lg bg-card p-0">
          <FormSectionHeader title="存储关联" description="环境必须绑定一个已创建的存储配置" />
          {storageSnapshot && storageConfigurations.length === 0 ? (
            <div className="px-5 pb-4">
              <Alert variant="warning" className="rounded-xl">
                <div className="font-medium">还没有存储配置</div>
                <p className="m-0 mt-0.5 text-sm leading-relaxed">
                  环境必须绑定一个存储配置，构建产物会发布到这个存储里。请先添加存储，再回来创建环境。
                </p>
                {onCreateStorage && canManageStorage ? (
                  <Button
                    className="mt-2 h-8 gap-1.5 rounded-lg px-3"
                    onClick={onCreateStorage}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    去添加存储
                    <ArrowRight />
                  </Button>
                ) : null}
                {canManageStorage ? null : (
                  <p className="m-0 mt-1.5 text-xs">你没有存储管理权限，请联系平台管理员。</p>
                )}
              </Alert>
            </div>
          ) : null}
          <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
            <FormSectionField label="存储配置" required>
              <Controller
                control={control}
                name="storageConfigurationId"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={isStorageFetching || storageConfigurations.length === 0}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue
                        placeholder={isStorageFetching ? "加载存储配置中" : "选择一个存储配置"}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {storageConfigurations.map((configuration) => (
                        <SelectItem key={configuration.id} value={configuration.id}>
                          {buildStorageOptionLabel(configuration)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormSectionField>
            <FormSectionField label="环境描述">
              <Input placeholder="例如：用于 QA 验收与集成验证" {...register("description")} />
            </FormSectionField>
          </div>
        </Card>
        <Card className="rounded-lg bg-card p-0">
          <FormSectionHeader
            title="默认生效方式"
            description="新建发布时默认选中的生效方式，发布时可以改。提测单固定立即生效，回滚固定立即生效"
          />
          <div className="px-5 pb-5">
            <Controller
              control={control}
              name="defaultUpdateMode"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full" aria-label="默认生效方式">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {updateModeOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </Card>
        <Card className="rounded-lg bg-card p-0">
          <FormSectionHeader
            title="发布权限"
            description="生产环境保持受保护，测试环境可以取消保护，让开发、测试同学自己发布"
          />
          <div className="px-5 pb-5">
            <Controller
              control={control}
              name="protected"
              render={({ field }) => (
                <div className="flex items-start gap-2">
                  <Checkbox
                    id="environment-protected"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                  <label
                    htmlFor="environment-protected"
                    className="cursor-pointer text-sm leading-5"
                  >
                    <span className="text-foreground">受保护环境</span>
                    <span className="mt-0.5 block text-muted-foreground text-xs">
                      {protectedHint}
                    </span>
                  </label>
                </div>
              )}
            />
          </div>
        </Card>
        <Card className="rounded-lg bg-card p-0">
          <FormSectionHeader
            title="提测单"
            description="开启后，这个环境里的提测单会对客户端生效：成员账号请求时拿到提测单里的构建"
          />
          <div className="px-5 pb-5">
            <Controller
              control={control}
              name="allowTestPlans"
              render={({ field }) => (
                <div className="flex items-start gap-2">
                  <Checkbox
                    id="environment-allow-test-plans"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                  <label
                    htmlFor="environment-allow-test-plans"
                    className="cursor-pointer text-sm leading-5"
                  >
                    <span className="text-foreground">允许提测单</span>
                    <span className="mt-0.5 block text-muted-foreground text-xs">
                      {allowTestPlansHint}
                    </span>
                  </label>
                </div>
              )}
            />
          </div>
        </Card>
      </DrawerBody>
      <DrawerFooter>
        <Button variant="outline" type="button" onClick={onBack}>
          取消
        </Button>
        <Button
          type="submit"
          disabled={!isEditMode && storageConfigurations.length === 0}
          loading={isSubmitting}
        >
          {isEditMode ? "保存修改" : "保存环境"}
        </Button>
      </DrawerFooter>
    </form>
  );
}

/** 新建、编辑环境的右侧抽屉，叠在环境列表之上。 */
export function EnvironmentFormDrawer(props: EnvironmentCreatePageProps) {
  return (
    <Drawer isOpen onClose={props.onBack} className="max-w-xl">
      <EnvironmentCreatePage {...props} />
    </Drawer>
  );
}

async function updateExistingEnvironment(
  environmentId: string | undefined,
  input: EnvironmentMutationInput,
) {
  if (!environmentId) {
    throw new Error("Environment id is required");
  }

  return updateEnvironment(environmentId, input);
}

// 写成一个字符串，避免 JSX 换行在中文句子之间插入空格。
const protectedHint =
  "开启后，在这个环境发布、停用、回滚、调整灰度还需要「受保护环境」权限（负责人、发布、发布管理员）。开发、测试只能在未保护的环境发布。";

const allowTestPlansHint =
  "默认关闭。提测单按客户端上报的 userId 匹配，它决定的是给谁下发哪个包，不是访问控制。";

function buildInitialForm(environment?: RuntimeEnvironment): EnvironmentFormState {
  if (!environment) {
    return defaultForm;
  }

  return {
    allowTestPlans: environment.allowTestPlans,
    protected: environment.protected,
    code: environment.id,
    defaultUpdateMode: environment.defaultUpdateMode,
    description: environment.description,
    icon: environment.icon,
    name: environment.name,
    status: environment.status,
    storageConfigurationId: environment.storageConfigurationId,
    tone: environment.tone,
  };
}

function buildEnvironmentInput(
  form: EnvironmentFormState,
  environment?: RuntimeEnvironment,
): EnvironmentMutationInput {
  return {
    allowTestPlans: form.allowTestPlans,
    protected: form.protected,
    code: form.code.trim(),
    defaultUpdateMode: form.defaultUpdateMode,
    description: form.description.trim(),
    icon: form.icon,
    name: form.name.trim(),
    status: form.status ?? environment?.status ?? defaultForm.status,
    storageConfigurationId: form.storageConfigurationId,
    tone: form.tone,
  };
}

function validateEnvironmentInput(
  input: EnvironmentMutationInput,
  storageConfigurations: StorageConfigRecord[],
) {
  if (storageConfigurations.length === 0) {
    return "请先在存储管理中新增一个存储配置";
  }

  if (!input.code || !input.name || !input.storageConfigurationId) {
    return "请完整填写环境 ID、环境名称和存储配置";
  }

  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(input.code)) {
    return "环境 ID 需以字母开头，只能包含字母、数字、下划线和中划线";
  }

  return "";
}

function buildStorageOptionLabel(configuration: StorageConfigRecord) {
  return `${configuration.name} · ${configuration.bucket}`;
}
