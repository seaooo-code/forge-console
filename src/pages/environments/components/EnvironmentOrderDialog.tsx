import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { type PointerEvent, useRef, useState } from "react";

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
import { cn } from "@/lib/utils";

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
  const listRef = useRef<HTMLUListElement>(null);
  const [order, setOrder] = useState(() => environments.map((item) => item.id));
  const [draggingId, setDraggingId] = useState("");
  const [announcement, setAnnouncement] = useState("");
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

  const moveTo = (id: string, target: number) => {
    const ids = ordered.map((item) => item.id);
    const from = ids.indexOf(id);
    if (save.isPending || target < 0 || target >= ids.length || target === from) return;
    ids.splice(target, 0, ...ids.splice(from, 1));
    setOrder(ids);
    setAnnouncement(`${ordered[from].name}移到第 ${target + 1} 个`);
  };

  const dragTo = (event: PointerEvent) => {
    if (!draggingId || !listRef.current) return;
    const rows = [...listRef.current.children];
    const target = rows.findIndex((row) => event.clientY < row.getBoundingClientRect().bottom);
    moveTo(draggingId, target === -1 ? rows.length - 1 : target);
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
        <ul
          ref={listRef}
          className="m-0 flex list-none flex-col gap-2 p-0"
          onLostPointerCapture={() => setDraggingId("")}
          onPointerMove={dragTo}
        >
          {ordered.map((environment, index) => (
            <li
              key={environment.id}
              className={cn(
                "flex select-none items-center gap-3 rounded-xl bg-secondary py-2 pr-2 pl-1",
                draggingId === environment.id && "bg-primary-soft shadow-lg",
              )}
            >
              {/* 只给鼠标和触屏用，键盘和读屏用右边的上移、下移。指针捕获放在列表上：行换位置时节点会移动，捕获在行上会丢。 */}
              <span
                aria-hidden="true"
                className={cn(
                  "-mr-2 flex h-11 w-9 shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground",
                  draggingId && "cursor-grabbing",
                )}
                data-drag-handle={environment.id}
                onPointerDown={(event) => {
                  if (event.button !== 0 || save.isPending) return;
                  event.preventDefault();
                  listRef.current?.setPointerCapture(event.pointerId);
                  setDraggingId(environment.id);
                }}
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
                  aria-disabled={index === 0}
                  aria-label={`上移 ${environment.name}`}
                  className="aria-disabled:opacity-30"
                  onClick={() => moveTo(environment.id, index - 1)}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <ArrowUp />
                </Button>
                <Button
                  aria-disabled={index === ordered.length - 1}
                  aria-label={`下移 ${environment.name}`}
                  className="aria-disabled:opacity-30"
                  onClick={() => moveTo(environment.id, index + 1)}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <ArrowDown />
                </Button>
              </span>
            </li>
          ))}
        </ul>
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
          onClick={() => save.mutate(ordered.map((item) => item.id))}
          type="button"
        >
          保存
        </Button>
      </FormDialogFooter>
    </FormDialog>
  );
}
