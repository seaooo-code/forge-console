import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";

import { applicationScopeOptionsQueryKey, fetchApplicationScopeOptions } from "@/api/applications";
import {
  createRoleRequest,
  fetchRoles,
  roleDurationOptions,
  roleRequestsRootQueryKey,
  roleScopeLabels,
  rolesQueryKey,
} from "@/api/roles";
import { Drawer, DrawerBody, DrawerFooter, DrawerHeader } from "@/components/common/Drawer";
import { Field } from "@/components/common/Field";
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

type RoleRequestDrawerProps = {
  onClose: () => void;
  onSubmitted: () => void;
};

/** 申请角色：应用级角色还要选应用；期限从审批通过时起算。 */
export function RoleRequestDrawer({ onClose, onSubmitted }: RoleRequestDrawerProps) {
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
    watch,
  } = useForm<RoleRequestFormState>({
    // 应用默认取左上角当前选中的应用，申请应用级角色时通常就是在为它申请。
    defaultValues: {
      applicationId: currentApplicationId,
      durationDays: 30,
      reason: "",
      roleKey: "",
    },
  });
  const roleKey = watch("roleKey");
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
    <Drawer isOpen onClose={mutation.isPending ? undefined : onClose} className="max-w-xl">
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit((form) => mutation.mutate(form))}
      >
        <DrawerHeader
          title="申请权限"
          description="应用级角色由该应用的负责人审批，租户级角色由租户管理员审批"
          onClose={onClose}
        />
        <DrawerBody className="space-y-4">
          {mutation.error ? <Alert variant="danger">{mutation.error.message}</Alert> : null}
          <Field
            label="角色"
            required
            error={errors.roleKey?.message}
            hint={role?.description || "角色包含的权限可以在「角色与权限」里查看"}
          >
            <Controller
              control={control}
              name="roleKey"
              rules={{ required: "请选择角色" }}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full" aria-label="角色">
                    <SelectValue placeholder="选择角色" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((item) => (
                      <SelectItem key={item.key} value={item.key}>
                        {item.name} · {roleScopeLabels[item.scope]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          {role?.scope === "application" ? (
            <Field label="应用" required error={errors.applicationId?.message}>
              <Controller
                control={control}
                name="applicationId"
                rules={{
                  validate: (value) =>
                    role?.scope !== "application" || Boolean(value) || "请选择应用",
                }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="w-full" aria-label="应用">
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
          <Field label="期限" hint="从审批通过时开始计算，到期后自动失效">
            <Controller
              control={control}
              name="durationDays"
              render={({ field }) => (
                <Select
                  value={String(field.value)}
                  onValueChange={(value) => field.onChange(Number(value))}
                >
                  <SelectTrigger className="w-full" aria-label="期限">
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
          <Field label="理由" htmlFor="role-request-reason" required error={errors.reason?.message}>
            <Textarea
              id="role-request-reason"
              rows={3}
              maxLength={500}
              placeholder="例如：负责 12 月版本上线，需要在生产环境发布"
              {...register("reason", {
                validate: (value) => value.trim().length > 0 || "请填写理由",
              })}
            />
          </Field>
        </DrawerBody>
        <DrawerFooter>
          <Button variant="outline" type="button" onClick={onClose} disabled={mutation.isPending}>
            取消
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            提交申请
          </Button>
        </DrawerFooter>
      </form>
    </Drawer>
  );
}
