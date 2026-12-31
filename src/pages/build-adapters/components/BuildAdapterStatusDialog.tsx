import { useQueryClient } from "@tanstack/react-query";

import { DeleteDialog } from "@/components/common/DeleteDialog";
import { showToast } from "@/store/use-toast-store";

import { buildAdaptersRootQueryKey, setBuildAdapterStatus } from "../api/build-adapters-snapshot";
import type { BuildAdapter } from "../types";

/** 停用或启用适配器。停用时说明引用它的模块会怎样。 */
export function BuildAdapterStatusDialog({
  adapter,
  onClose,
}: {
  adapter: BuildAdapter;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const isActive = adapter.status === "active";

  return (
    <DeleteDialog
      confirmLabel={isActive ? "停用" : "启用"}
      description={
        isActive
          ? adapter.moduleCount
            ? `使用它的 ${adapter.moduleCount} 个模块会不能开始新的构建，已有的构建和发布不受影响。`
            : "没有模块在用它，停用后也不能再选它。"
          : "模块可以重新选用它。"
      }
      name={adapter.name}
      onClose={onClose}
      onConfirm={async () => {
        await setBuildAdapterStatus(adapter.id, isActive ? "disable" : "enable");
        await queryClient.invalidateQueries({ queryKey: buildAdaptersRootQueryKey });
        onClose();
        showToast(`${adapter.name} 已${isActive ? "停用" : "启用"}`);
      }}
      tone={isActive ? "danger" : "default"}
    />
  );
}
