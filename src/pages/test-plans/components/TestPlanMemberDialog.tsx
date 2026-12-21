import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Field } from "@/components/common/Field";
import { Modal, ModalFooter, ModalHeader } from "@/components/common/Modal";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import type { TestPlanMemberDraft, TestPlanMemberFormState } from "../types";
import { parseTestPlanMembers } from "../utils";

type TestPlanMemberDialogProps = {
  error: string;
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (members: TestPlanMemberDraft[]) => void;
};

/**
 * 添加成员：成员是客户端请求 manifest 时上报的 userId（例如登录账号 ID），不是 Forge 用户。
 * 支持一次粘贴多行，每行一个 userId，后面可以跟备注。
 */
export function TestPlanMemberDialog({
  error,
  isOpen,
  isPending,
  onClose,
  onSubmit,
}: TestPlanMemberDialogProps) {
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<TestPlanMemberFormState>({ defaultValues: { text: "" } });
  const text = useWatch({ control, name: "text" });
  const parsed = parseTestPlanMembers(text);

  useEffect(() => {
    if (isOpen) {
      reset({ text: "" });
    }
  }, [isOpen, reset]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={isPending ? undefined : onClose}
      labelledBy="test-plan-member-title"
    >
      <form onSubmit={handleSubmit(() => onSubmit(parsed.members))}>
        <ModalHeader
          title="添加成员"
          titleId="test-plan-member-title"
          description="填写客户端上报的 userId，例如测试账号的账号 ID，App 调试面板里可以看到。可以一次粘贴多行。"
        />
        <div className="mt-5 flex flex-col gap-4">
          <Field
            label="userId"
            required
            htmlFor="test-plan-member-text"
            hint="可以用换行或逗号分隔多个 userId；userId 后面跟文字是备注，例如「1001 测试同学 A」"
            error={errors.text?.message}
          >
            <Textarea
              id="test-plan-member-text"
              className="min-h-28 font-mono"
              placeholder={"1001 测试同学 A\n1002, 1003"}
              {...register("text", {
                validate: (value) => {
                  const result = parseTestPlanMembers(value);
                  if (result.invalidLines.length > 0) {
                    return `第 ${result.invalidLines.join("、")} 行格式不对：userId 是 1 到 64 位字母、数字和 . _ -`;
                  }
                  return result.members.length > 0 ? true : "请至少填写一个 userId";
                },
              })}
            />
          </Field>
          {parsed.members.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-muted-foreground text-xs">
                将添加 {parsed.members.length} 个成员
              </span>
              <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                {parsed.members.map((member) => (
                  <span
                    key={member.userId}
                    className="rounded-md bg-muted px-2 py-0.5 text-xs"
                    title={member.note || undefined}
                  >
                    <span className="font-mono">{member.userId}</span>
                    {member.note ? (
                      <span className="ml-1.5 text-muted-foreground">{member.note}</span>
                    ) : null}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          {error ? <Alert variant="danger">{error}</Alert> : null}
        </div>
        <ModalFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
            取消
          </Button>
          <Button type="submit" loading={isPending}>
            {parsed.members.length > 1 ? `添加 ${parsed.members.length} 个成员` : "添加"}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
