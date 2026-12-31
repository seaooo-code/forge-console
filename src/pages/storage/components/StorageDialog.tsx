import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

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
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { StorageConfigRecord } from "@/types/storage";

import {
  createStorageConfiguration,
  StorageAPIError,
  storageSnapshotQueryKey,
  testStorageConfiguration,
  updateStorageConfiguration,
} from "../api/storage-snapshot";
import type { StorageFormState } from "../types";
import { buildStorageInput, connectionSignature, validateHTTPURL } from "../utils";

/** 添加或编辑存储。连接信息要先测试通过，才能保存。 */
export function StorageDialog({
  onClose,
  onSaved,
  storage,
}: {
  onClose: () => void;
  onSaved: (storage: StorageConfigRecord) => void;
  storage?: StorageConfigRecord;
}) {
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState("");
  // 上次测试通过的连接信息；空字符串表示还没有测试通过。
  const [testedSignature, setTestedSignature] = useState("");
  const {
    control,
    formState: { defaultValues, errors, isSubmitting },
    getValues,
    handleSubmit,
    register,
  } = useForm<StorageFormState>({
    defaultValues: {
      accessKeyId: "",
      bucket: storage?.bucket ?? "",
      endpoint: storage?.endpoint ?? "",
      forcePathStyle: storage?.forcePathStyle ?? false,
      name: storage?.name ?? "",
      owner: { id: storage?.ownerUserId ?? "", name: storage?.owner ?? "" },
      publicBaseUrl: storage?.publicBaseUrl ?? "",
      region: storage?.region ?? "",
      secretAccessKey: "",
    },
  });
  const signature = connectionSignature({
    ...(defaultValues as StorageFormState),
    ...useWatch({ control }),
  } as StorageFormState);
  const isUntouched =
    Boolean(storage) && signature === connectionSignature(defaultValues as StorageFormState);
  const isTested = signature === testedSignature;
  const canSave = isTested || isUntouched;

  const submit = async (form: StorageFormState) => {
    setSubmitError("");
    const input = buildStorageInput(form, isTested || !storage ? "healthy" : storage.status);
    try {
      if (!canSave) {
        await testStorageConfiguration(input, storage?.id);
        setTestedSignature(connectionSignature(form));
        return;
      }
      const saved = await (storage
        ? updateStorageConfiguration(storage.id, input)
        : createStorageConfiguration(input));
      await queryClient.invalidateQueries({ queryKey: storageSnapshotQueryKey });
      onSaved(saved);
    } catch (cause) {
      const detail = cause instanceof StorageAPIError ? cause.payload?.detail : undefined;
      setSubmitError(
        detail
          ? `没有连上：${detail}`
          : cause instanceof Error
            ? cause.message
            : "没有成功，请重试",
      );
    }
  };

  const required = (message: string) => (value: string) => Boolean(value.trim()) || message;

  return (
    <FormDialog
      describedBy="storage-description"
      isOpen
      labelledBy="storage-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(submit)}>
        <FormDialogHeader
          description="阿里云、腾讯云、华为云、AWS 和 MinIO 等兼容 S3 的存储都可以用，测试通过才能保存"
          descriptionId="storage-description"
          title={storage ? `编辑 ${storage.name}` : "添加存储"}
          titleId="storage-title"
        />
        <FormDialogBody className="space-y-5">
          <Field error={errors.name?.message} htmlFor="storage-name" label="名称">
            <Input
              aria-invalid={errors.name ? true : undefined}
              id="storage-name"
              placeholder="例如：生产存储"
              {...register("name", { validate: required("请填写名称") })}
            />
          </Field>
          <Field error={errors.bucket?.message} htmlFor="storage-bucket" label="存储桶">
            <Input
              aria-invalid={errors.bucket ? true : undefined}
              className="font-mono"
              id="storage-bucket"
              placeholder="mall-bundles"
              {...register("bucket", { validate: required("请填写存储桶") })}
            />
          </Field>
          <Field
            error={errors.region?.message}
            hint="MinIO 没有单独设置过区域的话，填 us-east-1"
            htmlFor="storage-region"
            label="区域"
          >
            <Input
              aria-invalid={errors.region ? true : undefined}
              className="font-mono"
              id="storage-region"
              placeholder="cn-hangzhou"
              {...register("region", { validate: required("请填写区域") })}
            />
          </Field>
          <Field
            error={errors.endpoint?.message}
            hint="服务商提供的 S3 兼容地址，不带存储桶名"
            htmlFor="storage-endpoint"
            label="服务地址"
          >
            <Input
              aria-invalid={errors.endpoint ? true : undefined}
              id="storage-endpoint"
              inputMode="url"
              placeholder="https://"
              {...register("endpoint", { validate: validateHTTPURL })}
            />
          </Field>
          <Controller
            control={control}
            name="forcePathStyle"
            render={({ field }) => (
              <CheckField
                checked={field.value}
                hint="MinIO 等自建的存储一般要勾选，否则会提示找不到域名"
                id="storage-force-path-style"
                label="把存储桶名放在路径里"
                onChange={field.onChange}
              />
            )}
          />
          <Field
            error={errors.publicBaseUrl?.message}
            hint="App 从这个地址下载，一般是 CDN 的地址。不填就由 Forge 转发。"
            htmlFor="storage-public-url"
            label="下载地址（选填）"
          >
            <Input
              aria-invalid={errors.publicBaseUrl ? true : undefined}
              id="storage-public-url"
              inputMode="url"
              placeholder="https://cdn.example.com"
              {...register("publicBaseUrl", {
                validate: (value) => !value.trim() || validateHTTPURL(value),
              })}
            />
          </Field>
          <Field
            error={errors.accessKeyId?.message}
            hint={storage ? "不填就不改" : undefined}
            htmlFor="storage-access-key"
            label={storage ? "Access Key ID（选填）" : "Access Key ID"}
          >
            <Input
              aria-invalid={errors.accessKeyId ? true : undefined}
              autoComplete="off"
              className="font-mono"
              id="storage-access-key"
              {...register("accessKeyId", {
                validate: (value) =>
                  Boolean(value.trim()) ||
                  (storage
                    ? !getValues("secretAccessKey").trim() || "两个密钥要一起填"
                    : "请填写 Access Key ID"),
              })}
            />
          </Field>
          <Field
            error={errors.secretAccessKey?.message}
            hint={storage ? "换密钥时，两个要一起填" : "加密保存，之后不再显示"}
            htmlFor="storage-secret-key"
            label={storage ? "Secret Access Key（选填）" : "Secret Access Key"}
          >
            <Input
              aria-invalid={errors.secretAccessKey ? true : undefined}
              autoComplete="new-password"
              id="storage-secret-key"
              type="password"
              {...register("secretAccessKey", {
                validate: (value) =>
                  Boolean(value.trim()) ||
                  (storage
                    ? !getValues("accessKeyId").trim() || "两个密钥要一起填"
                    : "请填写 Secret Access Key"),
              })}
            />
          </Field>
          <Controller
            control={control}
            name="owner"
            render={({ field }) => (
              <Field error={errors.owner?.message} htmlFor="storage-owner" label="负责人">
                <UserPicker
                  id="storage-owner"
                  inputRef={field.ref}
                  invalid={Boolean(errors.owner)}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  value={field.value}
                />
              </Field>
            )}
            rules={{ validate: validatePickedUser }}
          />
        </FormDialogBody>
        <FormDialogFooter
          message={
            submitError ? (
              <Alert variant="danger">{submitError}</Alert>
            ) : isTested ? (
              <Alert variant="success">连接正常，可以保存了。</Alert>
            ) : testedSignature ? (
              <Alert variant="warning">连接信息改过了，要重新测试。</Alert>
            ) : null
          }
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit">
            {canSave ? "保存" : "测试连接"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
