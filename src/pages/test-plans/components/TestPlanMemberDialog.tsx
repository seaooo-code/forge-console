import { useForm, useWatch } from "react-hook-form";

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
import { Textarea } from "@/components/ui/textarea";

import type { TestPlanMemberDraft, TestPlanMemberFormState } from "../types";
import { parseTestPlanMembers, validateTestPlanMembers } from "../utils";

type TestPlanMemberDialogProps = {
  error: string;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (members: TestPlanMemberDraft[]) => void;
};

/**
 * 添加测试账号：账号是客户端请求 manifest 时上报的 userId，不是 Forge 用户。
 * 支持一次粘贴多行，每行一个，后面可以跟备注。
 */
export function TestPlanMemberDialog({
  error,
  isPending,
  onClose,
  onSubmit,
}: TestPlanMemberDialogProps) {
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<TestPlanMemberFormState>({ defaultValues: { text: "" } });
  const { members } = parseTestPlanMembers(useWatch({ control, name: "text" }));

  return (
    <FormDialog
      className="max-w-md"
      describedBy="test-plan-member-description"
      isOpen
      labelledBy="test-plan-member-title"
      onClose={isPending ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit(() => onSubmit(members))}
      >
        <FormDialogHeader
          description="填 App 里的登录账号，调试面板里能看到。"
          descriptionId="test-plan-member-description"
          title="添加测试账号"
          titleId="test-plan-member-title"
        />
        <FormDialogBody className="space-y-4">
          <Field
            error={errors.text?.message}
            hint="每行一个，后面可以加备注"
            htmlFor="test-plan-member-text"
            label="账号"
          >
            <Textarea
              aria-invalid={Boolean(errors.text)}
              className="min-h-28"
              id="test-plan-member-text"
              placeholder={"1001 测试号 1\n1002"}
              {...register("text", { validate: validateTestPlanMembers })}
            />
          </Field>
          {error ? <Alert variant="danger">{error}</Alert> : null}
        </FormDialogBody>
        <FormDialogFooter>
          <FormDialogCancel disabled={isPending} />
          <Button loading={isPending} type="submit">
            {members.length > 1 ? `添加 ${members.length} 个账号` : "添加"}
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
