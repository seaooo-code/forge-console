import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link } from "react-router";

import { CheckField } from "@/components/common/CheckField";
import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { UserPicker, validatePickedUser } from "@/components/common/UserPicker";
import { PageEmptyState, PageErrorState } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuthStore } from "@/store/use-auth-store";

import {
  applicationOptionsQueryKey,
  applicationsRootQueryKey,
} from "../api/application-list-filters";
import {
  createApplication,
  fetchApplicationOptions,
  updateApplication,
} from "../api/applications-snapshot";
import { applicationSlugPattern } from "../constants";
import type {
  ApplicationFormState,
  ApplicationOptions,
  ApplicationWithDetail,
  HostApplication,
} from "../types";
import { buildApplicationInput, buildInitialForm } from "../utils";

type ApplicationFormDialogProps = {
  onClose: () => void;
  onSaved: (application: HostApplication) => void;
  /** 编辑已有应用时传入。 */
  source?: ApplicationWithDetail;
};

/** 新建或编辑应用。平台和环境选项加载完才渲染表单，默认值只取一次。 */
export function ApplicationFormDialog(props: ApplicationFormDialogProps) {
  const { onClose, source } = props;
  const { data: options, error } = useQuery({
    queryFn: fetchApplicationOptions,
    queryKey: applicationOptionsQueryKey,
  });

  if (options?.environments.length) return <ApplicationForm {...props} options={options} />;
  return (
    <FormDialog isOpen labelledBy="application-form-title" onClose={onClose}>
      <FormDialogHeader
        title={source ? `编辑 ${source.application.name}` : "新建应用"}
        titleId="application-form-title"
      />
      <FormDialogBody className="pb-6">
        {error ? (
          <PageErrorState message={error.message} title="选项加载失败" />
        ) : options ? (
          <PageEmptyState
            action={
              <Button asChild>
                <Link to="/environments/new">去新建环境</Link>
              </Button>
            }
            description="应用至少要启用一个环境，例如测试和生产。"
            icon={Layers}
            title="先新建环境"
          />
        ) : (
          <div className="h-80 animate-pulse rounded-xl bg-card" />
        )}
      </FormDialogBody>
    </FormDialog>
  );
}

function ApplicationForm({
  onClose,
  onSaved,
  options,
  source,
}: ApplicationFormDialogProps & { options: ApplicationOptions }) {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.session?.user);
  const [submitError, setSubmitError] = useState("");
  const initialForm = buildInitialForm(options, source);
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<ApplicationFormState>({
    defaultValues: source
      ? initialForm
      : { ...initialForm, owner: { id: user?.id ?? "", name: user?.name ?? "" } },
  });

  const submit = async (form: ApplicationFormState) => {
    setSubmitError("");
    try {
      const input = buildApplicationInput(form, options);
      const saved = await (source
        ? updateApplication(source.application.slug, input)
        : createApplication(input));
      await queryClient.invalidateQueries({ queryKey: applicationsRootQueryKey });
      onSaved(saved.application);
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : "没有保存成功，请重试");
    }
  };

  return (
    <FormDialog
      className="max-w-xl"
      describedBy="application-form-description"
      isOpen
      labelledBy="application-form-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(submit)}>
        <FormDialogHeader
          description={source ? undefined : "一个应用对应一个 App，建好后给它添加模块"}
          descriptionId="application-form-description"
          title={source ? `编辑 ${source.application.name}` : "新建应用"}
          titleId="application-form-title"
        />
        <FormDialogBody className="space-y-5">
          <Field error={errors.name?.message} htmlFor="application-name" label="名称">
            <Input
              aria-invalid={errors.name ? true : undefined}
              id="application-name"
              placeholder="例如：商城 App"
              {...register("name", { validate: (value) => Boolean(value.trim()) || "请填写名称" })}
            />
          </Field>
          <Field
            error={errors.slug?.message}
            hint={source ? "建好后不能改" : "会出现在 App 拉取版本的地址里，建好后不能改"}
            htmlFor="application-slug"
            label="标识"
          >
            <Input
              aria-invalid={errors.slug ? true : undefined}
              className="font-mono read-only:text-muted-foreground"
              id="application-slug"
              placeholder="例如：mall"
              readOnly={Boolean(source)}
              {...register("slug", {
                validate: (value) =>
                  !value.trim()
                    ? "请填写标识"
                    : applicationSlugPattern.test(value.trim()) ||
                      "只能用小写字母、数字和连字符，连字符不能在开头或结尾",
              })}
            />
          </Field>
          <Field error={errors.description?.message} htmlFor="application-description" label="说明">
            <Textarea
              aria-invalid={errors.description ? true : undefined}
              id="application-description"
              placeholder="这个 App 是做什么的"
              rows={2}
              {...register("description", {
                validate: (value) => Boolean(value.trim()) || "请填写说明",
              })}
            />
          </Field>
          <Field error={errors.owner?.message} htmlFor="application-owner" label="负责人">
            <Controller
              control={control}
              name="owner"
              render={({ field }) => (
                <UserPicker
                  id="application-owner"
                  inputRef={field.ref}
                  invalid={Boolean(errors.owner)}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  value={field.value}
                />
              )}
              rules={{ validate: validatePickedUser }}
            />
          </Field>
          {(
            [
              {
                empty: "至少选一个平台",
                label: "平台",
                name: "platforms",
                options: options.platforms,
              },
              {
                empty: "至少启用一个环境",
                label: "启用的环境",
                name: "environments",
                options: options.environments,
              },
            ] as const
          ).map((group) => (
            <Controller
              control={control}
              key={group.name}
              name={group.name}
              render={({ field, fieldState }) => (
                <fieldset className="min-w-0 border-0 p-0">
                  <legend className="mb-1.5 p-0 font-medium text-sm">{group.label}</legend>
                  <div className="flex flex-wrap gap-x-6">
                    {group.options.map((option) => (
                      <CheckField
                        checked={field.value.includes(option.value)}
                        id={`application-${group.name}-${option.value}`}
                        key={option.value}
                        label={option.label}
                        onChange={(checked) =>
                          field.onChange(
                            checked
                              ? [...field.value, option.value]
                              : field.value.filter((value) => value !== option.value),
                          )
                        }
                      />
                    ))}
                  </div>
                  {fieldState.error ? (
                    <p className="m-0 text-destructive text-xs">{fieldState.error.message}</p>
                  ) : null}
                </fieldset>
              )}
              rules={{ validate: (value) => value.length > 0 || group.empty }}
            />
          ))}
        </FormDialogBody>
        <FormDialogFooter
          message={submitError ? <Alert variant="danger">{submitError}</Alert> : null}
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            {source ? "保存" : "创建"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
