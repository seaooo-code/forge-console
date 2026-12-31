import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";

import { applicationScopeOptionsQueryKey, fetchApplicationScopeOptions } from "@/api/applications";
import {
  createRoleRequest,
  fetchRoles,
  roleDurationOptions,
  roleRequestsRootQueryKey,
  rolesQueryKey,
} from "@/api/roles";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useApplicationScopeStore } from "@/store/use-application-scope-store";

import type { RoleRequestFormState } from "../types";

type RoleRequestDialogProps = {
  onClose: () => void;
  onSubmitted: () => void;
};

/** 申请角色：应用级角色还要选应用；期限从审批通过时起算。 */
export function RoleRequestDialog({ onClose, onSubmitted }: RoleRequestDialogProps) {
  const queryClient = useQueryClient();
  const currentApplicationId = useApplicationScopeStore((state) => state.applicationId);
  const { data: roles = [] } = useQuery({ queryFn: fetchRoles, queryKey: rolesQueryKey });
  const { data: applications = [] } = useQuery({
    queryFn: fetchApplicationScopeOptions,
    queryKey: applicationScopeOptionsQueryKey,
  });
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<RoleRequestFormState>({
    // 应用默认取侧边栏当前选中的应用，申请应用级角色时通常就是在为它申请。
    defaultValues: {
      applicationId: currentApplicationId,
      durationDays: 30,
      reason: "",
      roleKey: "",
    },
  });
  const roleKey = useWatch({ control, name: "roleKey" });
  const role = roles.find((item) => item.key === roleKey);
  const mutation = useMutation({
    mutationFn: (form: RoleRequestFormState) =>
      createRoleRequest({
        applicationId: role?.scope === "application" ? form.applicationId : "",
        durationDays: form.durationDays,
        reason: form.reason.trim(),
        roleKey: form.roleKey,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: roleRequestsRootQueryKey });
      onSubmitted();
    },
  });

  return (
    <FormDialog
      isOpen
      labelledBy="role-request-title"
      onClose={mutation.isPending ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit((form) => mutation.mutate(form))}
      >
        <FormDialogHeader
          description="应用里的角色由应用负责人审批，对所有应用生效的角色由管理员审批"
          title="申请权限"
          titleId="role-request-title"
        />
        <FormDialogBody className="space-y-5">
          <Field
            error={errors.roleKey?.message}
            hint={role?.description || "每个角色有哪些权限，可以在“设置”的“角色”里看"}
            htmlFor="role-request-role"
            label="角色"
          >
            <Controller
              control={control}
              name="roleKey"
              rules={{ required: "请选择角色" }}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    aria-invalid={errors.roleKey ? true : undefined}
                    className="w-full"
                    id="role-request-role"
                    ref={field.ref}
                  >
                    <SelectValue placeholder="选择角色" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((item) => (
                      <SelectItem key={item.key} value={item.key}>
                        {item.name}
                        {item.scope === "tenant" ? "，对所有应用生效" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          {role?.scope === "application" ? (
            <Field
              error={errors.applicationId?.message}
              htmlFor="role-request-application"
              label="应用"
            >
              <Controller
                control={control}
                name="applicationId"
                rules={{
                  validate: (value) =>
                    role?.scope !== "application" || Boolean(value) || "请选择应用",
                }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      aria-invalid={errors.applicationId ? true : undefined}
                      className="w-full"
                      id="role-request-application"
                      ref={field.ref}
                    >
                      <SelectValue placeholder="选择应用" />
                    </SelectTrigger>
                    <SelectContent>
                      {applications.map((application) => (
                        <SelectItem key={application.id} value={application.id}>
                          {application.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          ) : null}
          <Field hint="从通过时开始算，到期自动收回" htmlFor="role-request-duration" label="期限">
            <Controller
              control={control}
              name="durationDays"
              render={({ field }) => (
                <Select
                  value={String(field.value)}
                  onValueChange={(value) => field.onChange(Number(value))}
                >
                  <SelectTrigger className="w-full" id="role-request-duration">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {roleDurationOptions.map((option) => (
                      <SelectItem key={option.value} value={String(option.value)}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field error={errors.reason?.message} htmlFor="role-request-reason" label="理由">
            <Textarea
              aria-invalid={errors.reason ? true : undefined}
              id="role-request-reason"
              rows={3}
              maxLength={500}
              placeholder="例如：负责一月版本上线，需要在生产发布"
              {...register("reason", {
                validate: (value) => value.trim().length > 0 || "请填写理由",
              })}
            />
          </Field>
        </FormDialogBody>
        <FormDialogFooter
          message={mutation.error ? <Alert variant="danger">{mutation.error.message}</Alert> : null}
        >
          <FormDialogCancel disabled={mutation.isPending} />
          <Button type="submit" loading={mutation.isPending}>
            提交申请
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
