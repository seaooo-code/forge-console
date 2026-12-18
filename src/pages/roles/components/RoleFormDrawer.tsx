import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";

import {
  createRole,
  type PermissionInfo,
  type RoleRecord,
  roleScopeLabels,
  rolesQueryKey,
  updateRole,
} from "@/api/roles";
import { Drawer, DrawerBody, DrawerFooter, DrawerHeader } from "@/components/common/Drawer";
import { Field } from "@/components/common/Field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import type { RoleFormState } from "../types";
import { groupPermissions } from "../utils";

type RoleFormDrawerProps = {
  /** 编辑的角色；为 null 时新建。 */
  role: RoleRecord | null;
  permissions: PermissionInfo[];
  onClose: () => void;
  onSaved: (role: RoleRecord) => void;
};

/** 新建、编辑自定义角色。范围建好后不能改；应用级角色只能选应用权限。 */
export function RoleFormDrawer({ role, permissions, onClose, onSaved }: RoleFormDrawerProps) {
  const queryClient = useQueryClient();
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    setValue,
    watch,
  } = useForm<RoleFormState>({
    defaultValues: {
      description: role?.description ?? "",
      name: role?.name ?? "",
      permissions: role?.permissions ?? [],
      scope: role?.scope ?? "application",
    },
  });
  const scope = watch("scope");
  const selected = watch("permissions");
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

  const togglePermission = (key: PermissionInfo["key"], checked: boolean) => {
    const next = checked ? [...selected, key] : selected.filter((item) => item !== key);
    setValue("permissions", next, { shouldDirty: true, shouldValidate: true });
  };

  return (
    <Drawer isOpen onClose={mutation.isPending ? undefined : onClose} className="max-w-xl">
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit((form) => mutation.mutate(form))}
      >
        <DrawerHeader
          title={role ? `编辑角色「${role.name}」` : "新建角色"}
          description="修改权限会立即对所有持有该角色的人生效"
          onClose={onClose}
        />
        <DrawerBody className="space-y-4">
          {mutation.error ? <Alert variant="danger">{mutation.error.message}</Alert> : null}
          <Field label="名称" htmlFor="role-name" required error={errors.name?.message}>
            <Input
              id="role-name"
              autoComplete="off"
              maxLength={32}
              placeholder="例如：模块维护"
              {...register("name", {
                validate: (value) => value.trim().length > 0 || "请填写名称",
              })}
            />
          </Field>
          <Field label="说明" htmlFor="role-description">
            <Textarea
              id="role-description"
              maxLength={200}
              rows={2}
              placeholder="这个角色给谁用、能做什么"
              {...register("description")}
            />
          </Field>
          <Field
            label="范围"
            hint={
              scope === "tenant"
                ? "租户级角色里的应用权限对租户内所有应用生效"
                : "应用级角色在授予时选择应用，只在该应用内生效"
            }
          >
            <Controller
              control={control}
              name="scope"
              render={({ field }) => (
                <Select
                  value={field.value}
                  disabled={Boolean(role)}
                  onValueChange={(value) => {
                    field.onChange(value);
                    if (value === "application") {
                      // 切到应用级时去掉租户权限。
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
                >
                  <SelectTrigger className="w-full" aria-label="范围">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="application">{roleScopeLabels.application}</SelectItem>
                    <SelectItem value="tenant">{roleScopeLabels.tenant}</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Controller
            control={control}
            name="permissions"
            rules={{ validate: (value) => value.length > 0 || "至少选择一项权限" }}
            render={() => (
              <Field label="权限" required error={errors.permissions?.message}>
                <div className="space-y-4">
                  {groupPermissions(visiblePermissions).map((group) => (
                    <div key={group.name}>
                      <div className="mb-1.5 text-muted-foreground text-xs">{group.name}</div>
                      <div className="space-y-2">
                        {group.items.map((permission) => {
                          const id = `role-permission-${permission.key}`;
                          return (
                            <div key={permission.key} className="flex items-start gap-2">
                              <Checkbox
                                id={id}
                                checked={selected.includes(permission.key)}
                                onCheckedChange={(checked) =>
                                  togglePermission(permission.key, checked === true)
                                }
                              />
                              <label htmlFor={id} className="cursor-pointer text-sm leading-5">
                                <span className="text-foreground">{permission.name}</span>
                                <span className="ml-1.5 font-mono text-faint text-xs">
                                  {permission.key}
                                </span>
                                <span className="mt-0.5 block text-muted-foreground text-xs">
                                  {permission.description}
                                </span>
                              </label>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </Field>
            )}
          />
        </DrawerBody>
        <DrawerFooter>
          <Button variant="outline" type="button" onClick={onClose} disabled={mutation.isPending}>
            取消
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {role ? "保存修改" : "新建角色"}
          </Button>
        </DrawerFooter>
      </form>
    </Drawer>
  );
}
