import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";

import {
  createRole,
  type PermissionInfo,
  type RoleRecord,
  rolesQueryKey,
  updateRole,
} from "@/api/roles";
import { CheckField } from "@/components/common/CheckField";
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

import type { RoleFormState } from "../types";
import { groupPermissions } from "../utils";

type RoleFormDialogProps = {
  /** 编辑的角色；为 null 时新建。 */
  role: RoleRecord | null;
  permissions: PermissionInfo[];
  onClose: () => void;
  onSaved: (role: RoleRecord) => void;
};

/** 新建、编辑自定义角色。范围建好后不能改；应用级角色只能选应用权限。 */
export function RoleFormDialog({ role, permissions, onClose, onSaved }: RoleFormDialogProps) {
  const queryClient = useQueryClient();
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<RoleFormState>({
    defaultValues: {
      description: role?.description ?? "",
      name: role?.name ?? "",
      permissions: role?.permissions ?? [],
      scope: role?.scope ?? "application",
    },
  });
  const [scope, selected] = useWatch({ control, name: ["scope", "permissions"] });
  const visiblePermissions = permissions.filter(
    (permission) => scope === "tenant" || permission.scope === "application",
  );
  const mutation = useMutation({
    mutationFn: (form: RoleFormState) => {
      const input = {
        description: form.description.trim(),
        name: form.name.trim(),
        permissions: form.permissions,
        scope: form.scope,
      };
      return role ? updateRole(role.key, input) : createRole(input);
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: rolesQueryKey });
      onSaved(saved);
    },
  });

  return (
    <FormDialog
      className="max-w-xl"
      isOpen
      labelledBy="role-form-title"
      onClose={mutation.isPending ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit((form) => mutation.mutate(form))}
      >
        <FormDialogHeader
          description={role?.bindingCount ? "保存后，拥有这个角色的人马上按新的权限算" : undefined}
          title={role ? `编辑 ${role.name}` : "新建角色"}
          titleId="role-form-title"
        />
        <FormDialogBody className="space-y-5">
          <Field error={errors.name?.message} htmlFor="role-name" label="名称">
            <Input
              aria-invalid={errors.name ? true : undefined}
              id="role-name"
              maxLength={32}
              placeholder="例如：模块维护"
              {...register("name", { validate: (value) => Boolean(value.trim()) || "请填写名称" })}
            />
          </Field>
          <Field htmlFor="role-description" label="说明（选填）">
            <Input
              id="role-description"
              maxLength={200}
              placeholder="给谁用、能做什么"
              {...register("description")}
            />
          </Field>
          <Field
            hint={
              role
                ? "建好后不能改"
                : scope === "tenant"
                  ? "授予后，对现在和以后的所有应用都生效。建好后不能改。"
                  : "授予时选一个应用，只在那个应用里生效。建好后不能改。"
            }
            htmlFor="role-scope"
            label="范围"
          >
            <Controller
              control={control}
              name="scope"
              render={({ field }) => (
                <Select
                  disabled={Boolean(role)}
                  onValueChange={(value) => {
                    field.onChange(value);
                    if (value === "application") {
                      // 换成单个应用后，去掉只能对所有应用生效的权限。
                      setValue(
                        "permissions",
                        selected.filter((key) =>
                          permissions.some(
                            (permission) =>
                              permission.key === key && permission.scope === "application",
                          ),
                        ),
                      );
                    }
                  }}
                  value={field.value}
                >
                  <SelectTrigger className="w-full" id="role-scope">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="application">单个应用</SelectItem>
                    <SelectItem value="tenant">所有应用</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Controller
            control={control}
            name="permissions"
            render={({ field }) => (
              <Field error={errors.permissions?.message} label="权限">
                <div className="grid gap-2">
                  {groupPermissions(visiblePermissions).map((group, groupIndex) => (
                    <fieldset
                      className="m-0 min-w-0 rounded-xl border-0 bg-card p-4"
                      key={group.name}
                    >
                      <legend className="float-left mb-2 w-full p-0 font-semibold text-sm">
                        {group.name}
                      </legend>
                      <div className="clear-both grid gap-x-4 gap-y-2 sm:grid-cols-2">
                        {group.items.map((permission, index) => (
                          <CheckField
                            checked={field.value.includes(permission.key)}
                            className="items-start"
                            hint={permission.description}
                            id={`role-permission-${permission.key}`}
                            inputRef={groupIndex || index ? undefined : field.ref}
                            key={permission.key}
                            label={permission.name}
                            onChange={(checked) =>
                              setValue(
                                "permissions",
                                checked
                                  ? [...field.value, permission.key]
                                  : field.value.filter((key) => key !== permission.key),
                                { shouldDirty: true, shouldValidate: Boolean(errors.permissions) },
                              )
                            }
                          />
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>
              </Field>
            )}
            rules={{ validate: (value) => value.length > 0 || "至少选一项权限" }}
          />
        </FormDialogBody>
        <FormDialogFooter
          message={mutation.error ? <Alert variant="danger">{mutation.error.message}</Alert> : null}
        >
          <FormDialogCancel disabled={mutation.isPending} />
          <Button loading={mutation.isPending} type="submit">
            {role ? "保存" : "创建"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
