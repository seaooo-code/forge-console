import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { DeleteDialog } from "@/components/common/DeleteDialog";
import { SectionCard } from "@/components/layout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EnvironmentName } from "@/pages/environments";
import { showToast } from "@/store/use-toast-store";

import { deleteMyTestAccount, fetchMyTestAccounts, testAccountsQueryKey } from "../api";
import { TestAccountDialog } from "./TestAccountDialog";

/** 账号设置里的「我的测试账号」。 */
export function MyTestAccounts() {
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const { data: accounts, error } = useQuery({
    queryFn: fetchMyTestAccounts,
    queryKey: testAccountsQueryKey,
  });
  const [removing, setRemoving] = useState<{ environment: string; userId: string } | null>(null);

  return (
    <SectionCard
      actions={
        <Button onClick={() => setIsAdding(true)} type="button" variant="outline">
          <Plus />
          添加账号
        </Button>
      }
      description="加入提测单时会自动用这里的账号，不同环境分开保存。"
      title="我的测试账号"
    >
      {error ? (
        <Alert className="mb-3" variant="danger">
          {error.message}
        </Alert>
      ) : null}
      {accounts?.length === 0 ? (
        <p className="m-0 text-muted-foreground text-sm">还没有保存过。</p>
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {accounts?.map((account) => (
            <li
              key={`${account.environment}-${account.userId}`}
              className="flex items-center gap-3 rounded-xl bg-background py-2 pr-1.5 pl-3.5 text-sm"
            >
              <EnvironmentName
                className="w-20 shrink-0"
                environmentId={account.environment}
                fallback={account.environment}
              />
              <span className="min-w-0 flex-1 truncate">
                <span className="font-medium tabular-nums">{account.userId}</span>
                {account.note ? (
                  <span className="ml-2 text-muted-foreground">{account.note}</span>
                ) : null}
              </span>
              <Button
                aria-label={`删除 ${account.userId}`}
                onClick={() => setRemoving(account)}
                size="icon"
                type="button"
                variant="ghost"
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {isAdding ? (
        <TestAccountDialog
          onClose={() => setIsAdding(false)}
          onSaved={(account) => {
            setIsAdding(false);
            showToast(`已保存 ${account.userId}`);
          }}
        />
      ) : null}
      {removing ? (
        <DeleteDialog
          description="已经加入的提测单不受影响。"
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await deleteMyTestAccount(removing.environment, removing.userId);
            await queryClient.invalidateQueries({ queryKey: testAccountsQueryKey });
            setRemoving(null);
            showToast(`已删除 ${removing.userId}`);
          }}
          title={`删除测试账号 ${removing.userId}？`}
        />
      ) : null}
    </SectionCard>
  );
}
