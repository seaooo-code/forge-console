import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EnvironmentName,
  environmentsSnapshotQueryKey,
  fetchEnvironmentsSnapshot,
} from "@/pages/environments";

import { saveMyTestAccount, type TestAccountRecord, testAccountsQueryKey } from "../api";
import type { TestAccountFormState } from "../types";
import { testPlanUserIdPattern } from "../utils";

/**
 * 添加我的测试账号：按环境保存常用的客户端 userId，加入提测单时一键带上。
 * 不同环境的账号体系可能不同，同一个数值在两个环境里可能是两个人，所以按环境区分。
 */
export function TestAccountDialog({
  environment = "",
  onClose,
  onSaved,
  submitLabel = "保存",
}: {
  /** 固定环境，例如从提测单里打开时；不传则由用户选。 */
  environment?: string;
  onClose: () => void;
  onSaved: (account: TestAccountRecord) => void;
  submitLabel?: string;
}) {
  const queryClient = useQueryClient();
  const { data: environmentSnapshot } = useQuery({
    queryFn: fetchEnvironmentsSnapshot,
    queryKey: environmentsSnapshotQueryKey,
  });
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<TestAccountFormState>({ defaultValues: { environment, note: "", userId: "" } });
  const save = useMutation({
    mutationFn: (form: TestAccountFormState) =>
      saveMyTestAccount({
        environment: form.environment,
        note: form.note.trim(),
        userId: form.userId.trim(),
      }),
    onSuccess: (account) => {
      void queryClient.invalidateQueries({ queryKey: testAccountsQueryKey });
      onSaved(account);
    },
  });

  return (
    <FormDialog
      className="max-w-md"
      describedBy="test-account-description"
      isOpen
      labelledBy="test-account-title"
      onClose={save.isPending ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit((form) => save.mutate(form))}
      >
        <FormDialogHeader
          description="保存后，加入提测单时会自动用这个账号。"
          descriptionId="test-account-description"
          title="添加我的测试账号"
          titleId="test-account-title"
        />
        <FormDialogBody className="space-y-5">
          {environment ? null : (
            <Field
              error={errors.environment?.message}
              htmlFor="test-account-environment"
              label="环境"
            >
              <Controller
                control={control}
                name="environment"
                render={({ field }) => (
                  <Select onValueChange={field.onChange} value={field.value}>
                    <SelectTrigger className="w-full" id="test-account-environment" ref={field.ref}>
                      <SelectValue placeholder="选择环境" />
                    </SelectTrigger>
                    <SelectContent>
                      {environmentSnapshot?.environments.map((env) => (
                        <SelectItem key={env.id} value={env.id}>
                          <EnvironmentName environmentId={env.id} fallback={env.name} />
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                rules={{ required: "选一个环境" }}
              />
            </Field>
          )}
          <Field
            error={errors.userId?.message}
            hint="App 里的登录账号，调试面板里能看到"
            htmlFor="test-account-user"
            label="账号"
          >
            <Input
              aria-invalid={Boolean(errors.userId)}
              autoComplete="off"
              id="test-account-user"
              placeholder="例如：1001"
              {...register("userId", {
                validate: (value) =>
                  testPlanUserIdPattern.test(value.trim()) ||
                  (value.trim() ? "账号只能用字母、数字和 . _ -" : "填一下账号"),
              })}
            />
          </Field>
          <Field htmlFor="test-account-note" label="备注（选填）">
            <Input
              id="test-account-note"
              maxLength={64}
              placeholder="例如：测试号 2"
              {...register("note")}
            />
          </Field>
        </FormDialogBody>
        <FormDialogFooter
          message={save.error ? <Alert variant="danger">{save.error.message}</Alert> : null}
        >
          <FormDialogCancel disabled={save.isPending} />
          <Button loading={save.isPending} type="submit">
            {submitLabel}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
