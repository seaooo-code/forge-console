import { useState } from "react";
import { useForm } from "react-hook-form";

import { Field } from "@/components/common/Field";
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/common/FormDialog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { connectionNameMaxLength } from "../constants";
import type { CodeSourceConnection, GitLabConnectionFormValues } from "../types";
import { validateInstanceURL } from "../utils";

/** 新建 GitLab 连接，或者编辑它的名称和令牌。保存时后端会先用令牌连一次 GitLab。 */
export function GitLabConnectionDialog({
  connection,
  onClose,
  onSubmit,
}: {
  connection?: CodeSourceConnection;
  onClose: () => void;
  onSubmit: (values: GitLabConnectionFormValues) => Promise<void>;
}) {
  const [submitError, setSubmitError] = useState("");
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<GitLabConnectionFormValues>({
    defaultValues: {
      credential: "",
      name: connection?.name ?? "",
      webBaseUrl: connection?.webBaseUrl ?? "",
    },
  });

  return (
    <FormDialog
      describedBy="gitlab-connection-description"
      isOpen
      labelledBy="gitlab-connection-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit(async (values) => {
          setSubmitError("");
          try {
            await onSubmit(values);
          } catch (cause) {
            setSubmitError(cause instanceof Error ? cause.message : "没有保存成功，请重试");
          }
        })}
      >
        <FormDialogHeader
          description={
            connection
              ? "换了令牌的话，会先测试能不能连上再保存"
              : "用项目或群组的访问令牌，保存前会先测试能不能连上"
          }
          descriptionId="gitlab-connection-description"
          title={connection ? `编辑 ${connection.name}` : "连接 GitLab"}
          titleId="gitlab-connection-title"
        />
        <FormDialogBody className="space-y-5">
          <Field error={errors.name?.message} htmlFor="gitlab-connection-name" label="名称">
            <Input
              aria-invalid={errors.name ? true : undefined}
              id="gitlab-connection-name"
              placeholder="例如：公司 GitLab"
              {...register("name", {
                maxLength: {
                  message: `名称最多 ${connectionNameMaxLength} 个字符`,
                  value: connectionNameMaxLength,
                },
                validate: (value) => Boolean(value.trim()) || "请填写名称",
              })}
            />
          </Field>
          <Field
            error={errors.webBaseUrl?.message}
            hint={connection ? "建好后不能改" : "公司自己的 GitLab 就填它的首页地址"}
            htmlFor="gitlab-connection-url"
            label="地址"
          >
            <Input
              aria-invalid={errors.webBaseUrl ? true : undefined}
              className="read-only:text-muted-foreground"
              id="gitlab-connection-url"
              inputMode="url"
              placeholder="https://gitlab.com"
              readOnly={Boolean(connection)}
              {...register("webBaseUrl", {
                validate: connection ? undefined : validateInstanceURL,
              })}
            />
          </Field>
          <Field
            error={errors.credential?.message}
            hint={
              connection
                ? `不填就不改${connection.credentialPreview ? `，现在用的是 ${connection.credentialPreview}` : ""}`
                : "需要 read_api 和 read_repository 权限。要用 GitLab CI 构建，还需要 api 权限和 Developer 以上的角色。"
            }
            htmlFor="gitlab-connection-credential"
            label={connection ? "访问令牌（选填）" : "访问令牌"}
          >
            <Input
              aria-invalid={errors.credential ? true : undefined}
              autoComplete="new-password"
              id="gitlab-connection-credential"
              placeholder={connection ? undefined : "glpat-…"}
              type="password"
              {...register("credential", {
                validate: (value) =>
                  Boolean(connection) || Boolean(value.trim()) || "请填写访问令牌",
              })}
            />
          </Field>
        </FormDialogBody>
        <FormDialogFooter
          message={submitError ? <Alert variant="danger">{submitError}</Alert> : null}
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            {connection ? "保存" : "测试并保存"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
