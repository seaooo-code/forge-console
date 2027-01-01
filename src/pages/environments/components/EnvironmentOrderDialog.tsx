import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { moveItem, Reorder, useDragControls } from "motion/react";
import { type RefObject, useRef, useState } from "react";

import { EnvironmentIconTile } from "@/components/common/EnvironmentIcon";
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
  EnvironmentAPIError,
  environmentsSnapshotQueryKey,
  reorderEnvironments,
} from "../api/environments-snapshot";
import type { RuntimeEnvironment } from "../types";

type EnvironmentOrderDialogProps = {
  environments: RuntimeEnvironment[];
  onClose: () => void;
  onSaved: () => void;
};

/** 调整环境顺序：拖动或用上移、下移，保存后所有页面、所有人都按这个顺序显示。 */
export function EnvironmentOrderDialog({
  environments,
  onClose,
  onSaved,
}: EnvironmentOrderDialogProps) {
  const queryClient = useQueryClient();
  const [order, setOrder] = useState(() => environments.map((item) => item.id));
  const [announcement, setAnnouncement] = useState("");
  const listRef = useRef<HTMLUListElement>(null);
  // 调整期间别人新建的环境不在 order 里，排到最后，和后端新建环境的位置一致。
  const ordered = [
    ...order.flatMap((id) => environments.find((item) => item.id === id) ?? []),
    ...environments.filter((item) => !order.includes(item.id)),
  ];

  const save = useMutation({
    mutationFn: reorderEnvironments,
    onError: (error) => {
      if (error instanceof EnvironmentAPIError && error.status === 409) {
        return queryClient.invalidateQueries({ queryKey: environmentsSnapshotQueryKey });
      }
    },
    onSuccess: (snapshot) => {
      queryClient.setQueryData(environmentsSnapshotQueryKey, snapshot);
      onSaved();
    },
  });

  const ids = ordered.map((item) => item.id);
  const step = (index: number, offset: number) => {
    setOrder(moveItem(ids, index, index + offset));
    setAnnouncement(`${ordered[index].name}移到第 ${index + offset + 1} 个`);
  };

  return (
    <FormDialog
      describedBy="environment-order-description"
      isOpen
      labelledBy="environment-order-title"
      onClose={save.isPending ? undefined : onClose}
    >
      <FormDialogHeader
        description="排在上面的环境，在线上现状里显示在左边。保存后所有人看到的顺序都会变。"
        descriptionId="environment-order-description"
        title="调整环境顺序"
        titleId="environment-order-title"
      />
      <FormDialogBody>
        <Reorder.Group
          ref={listRef}
          axis="y"
          className="relative m-0 flex list-none flex-col gap-2 p-0"
          onReorder={setOrder}
          values={ids}
        >
          {ordered.map((environment, index) => (
            <EnvironmentOrderRow
              key={environment.id}
              environment={environment}
              isDisabled={save.isPending}
              isFirst={index === 0}
              isLast={index === ordered.length - 1}
              listRef={listRef}
              onStep={(offset) => step(index, offset)}
            />
          ))}
        </Reorder.Group>
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </FormDialogBody>
      <FormDialogFooter
        message={save.error ? <Alert variant="danger">{save.error.message}</Alert> : null}
      >
        <FormDialogCancel disabled={save.isPending} />
        <Button
          disabled={ordered.every((item, index) => item.id === environments[index].id)}
          loading={save.isPending}
          onClick={() => save.mutate(ids)}
          type="button"
        >
          保存
        </Button>
      </FormDialogFooter>
    </FormDialog>
  );
}

function EnvironmentOrderRow({
  environment,
  isDisabled,
  isFirst,
  isLast,
  listRef,
  onStep,
}: {
  environment: RuntimeEnvironment;
  isDisabled: boolean;
  isFirst: boolean;
  isLast: boolean;
  listRef: RefObject<HTMLUListElement | null>;
  onStep: (offset: -1 | 1) => void;
}) {
  const dragControls = useDragControls();
  // 弹窗打开时列表还在移动，那时量到的拖动范围不准；按下时重新渲染，Motion 会再量一次。
  const [, setPressCount] = useState(0);

  return (
    <Reorder.Item
      className="flex cursor-grab select-none items-center gap-3 rounded-xl bg-secondary py-2 pr-2 pl-1 outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
      data-environment-id={environment.id}
      dragConstraints={listRef}
      dragControls={dragControls}
      dragElastic={0.1}
      dragListener={false}
      layout="position"
      onPointerDown={(event) => {
        // 鼠标按住整行都能拖；触屏只能按住手柄，其余地方留给滚动。
        const target = event.target as HTMLElement;
        const canDrag =
          event.pointerType === "mouse"
            ? !target.closest("button")
            : target.closest("[data-drag-handle]");
        if (canDrag && !isDisabled) {
          setPressCount((count) => count + 1);
          dragControls.start(event);
        }
      }}
      transition={{ bounce: 0.12, duration: 0.35, type: "spring" }}
      value={environment.id}
      whileDrag={{ boxShadow: "0 12px 28px -8px rgb(0 0 0 / 0.28)", scale: 1.02 }}
    >
      <span
        aria-hidden="true"
        className="-mr-2 flex h-11 w-9 shrink-0 touch-none items-center justify-center text-muted-foreground"
        data-drag-handle
      >
        <GripVertical className="size-4" />
      </span>
      <EnvironmentIconTile icon={environment.icon} tone={environment.tone} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-sm">{environment.name}</span>
        <span className="block truncate text-muted-foreground text-xs">
          {environment.description || environment.id}
        </span>
      </span>
      <span className="flex shrink-0">
        {/* 到头时不用 disabled：按钮会失去焦点，键盘用户要重新找位置。 */}
        <Button
          aria-disabled={isFirst}
          aria-label={`上移 ${environment.name}`}
          className="transition-[opacity,background-color] aria-disabled:opacity-30"
          onClick={() => !isFirst && !isDisabled && onStep(-1)}
          size="icon"
          type="button"
          variant="ghost"
        >
          <ArrowUp />
        </Button>
        <Button
          aria-disabled={isLast}
          aria-label={`下移 ${environment.name}`}
          className="transition-[opacity,background-color] aria-disabled:opacity-30"
          onClick={() => !isLast && !isDisabled && onStep(1)}
          size="icon"
          type="button"
          variant="ghost"
        >
          <ArrowDown />
        </Button>
      </span>
    </Reorder.Item>
  );
}
