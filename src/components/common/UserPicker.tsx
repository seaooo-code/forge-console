import { type Ref, useState } from "react";

import {
  type AssignableUser,
  resolveAssignableUser,
  searchAssignableUsers,
} from "@/api/feishu-user-search";

import { OwnerPicker } from "./OwnerPicker";

/** 表单里选中的人。只输入了文字、还没从结果里选时 id 为空。 */
export type PickedUser = { id: string; name: string };

/** React Hook Form 的 validate：必须从搜索结果里选中一个人。 */
export const validatePickedUser = (user: PickedUser) =>
  Boolean(user.id) || "搜索姓名，再从结果里选一个人";

/** 搜索并选择一个人。通讯录里的人会先换成当前租户的 Forge 用户，表单只提交用户 id。 */
export function UserPicker({
  id,
  inputRef,
  invalid,
  onBlur,
  onChange,
  value,
}: {
  id: string;
  inputRef?: Ref<HTMLInputElement>;
  invalid?: boolean;
  onBlur?: () => void;
  onChange: (user: PickedUser) => void;
  value: PickedUser;
}) {
  const [error, setError] = useState("");

  return (
    <>
      <OwnerPicker<AssignableUser>
        id={id}
        inputRef={inputRef}
        invalid={invalid}
        onBlur={onBlur}
        onChange={(name) => onChange({ id: "", name })}
        onSelect={(selected) => {
          setError("");
          resolveAssignableUser(selected).then(
            (user) => onChange({ id: user.id, name: user.name }),
            (cause) => setError(cause instanceof Error ? cause.message : "没有选中，请重试"),
          );
        }}
        placeholder="搜索姓名或邮箱"
        searchUsers={searchAssignableUsers}
        value={value.name}
      />
      {error ? <p className="text-destructive text-xs">{error}</p> : null}
    </>
  );
}
