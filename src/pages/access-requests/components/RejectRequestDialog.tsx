import { useState } from "react";
import { useForm } from "react-hook-form";

import { type RoleRequestRecord, reviewRoleRequest } from "@/api/roles";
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

/** 不通过一个申请，要写明原因。 */
export function RejectRequestDialog({
  description,
  onClose,
  onRejected,
  request,
}: {
  description: string;
  onClose: () => void;
  onRejected: () => Promise<void>;
  request: RoleRequestRecord;
}) {
  const [submitError, setSubmitError] = useState("");
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm({ defaultValues: { comment: "" } });

  return (
    <FormDialog
      className="max-w-md"
      describedBy="reject-request-description"
      isOpen
      labelledBy="reject-request-title"
      onClose={isSubmitting ? undefined : onClose}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={handleSubmit(async ({ comment }) => {
          setSubmitError("");
          try {
            await reviewRoleRequest(request.id, "reject", comment.trim());
            await onRejected();
          } catch (cause) {
            setSubmitError(cause instanceof Error ? cause.message : "没有成功，请重试");
          }
        })}
      >
        <FormDialogHeader
          description={description}
          descriptionId="reject-request-description"
          title="不通过这个申请"
          titleId="reject-request-title"
        />
        <FormDialogBody>
          <Field error={errors.comment?.message} htmlFor="reject-request-comment" label="原因">
            <Textarea
              aria-invalid={errors.comment ? true : undefined}
              id="reject-request-comment"
              maxLength={500}
              placeholder="对方会看到"
              rows={3}
              {...register("comment", {
                validate: (value) => Boolean(value.trim()) || "请写明原因",
              })}
            />
          </Field>
        </FormDialogBody>
        <FormDialogFooter
          message={submitError ? <Alert variant="danger">{submitError}</Alert> : null}
        >
          <FormDialogCancel disabled={isSubmitting} />
          <Button loading={isSubmitting} type="submit" variant="destructive">
            不通过
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
