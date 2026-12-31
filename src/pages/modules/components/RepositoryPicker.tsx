import { skipToken, useQuery } from "@tanstack/react-query";
import { ExternalLink, LoaderCircle, Lock } from "lucide-react";
import { type Ref, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  connectionRepositoriesQueryKey,
  searchConnectionRepositories,
} from "../api/modules-snapshot";
import type {
  CodeSourceConnection,
  CodeSourceRepository,
  ModuleRepositorySelection,
} from "../types";

/** 在指定连接下搜索仓库，选中结果会写入后端仓库缓存，模块只提交连接 id 和外部仓库 id。 */
export function RepositoryPicker({
  connection,
  id,
  inputRef,
  invalid,
  onChange,
  value,
}: {
  connection: CodeSourceConnection | undefined;
  id?: string;
  inputRef?: Ref<HTMLInputElement>;
  invalid?: boolean;
  onChange: (value: ModuleRepositorySelection | null) => void;
  value: ModuleRepositorySelection | null;
}) {
  const [keyword, setKeyword] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const query = useDebouncedValue(keyword.trim());
  const connectionId = connection?.id ?? "";
  const shouldSearch = isOpen && connectionId !== "";
  const {
    data: repositories = [],
    error,
    isFetching,
  } = useQuery({
    queryFn: shouldSearch ? () => searchConnectionRepositories(connectionId, query) : skipToken,
    queryKey: connectionRepositoriesQueryKey(connectionId, query),
    retry: false,
    staleTime: 30_000,
  });

  const handleRepositorySelect = (repository: CodeSourceRepository) => {
    onChange({
      connectionId: repository.connectionId,
      defaultBranch: repository.defaultBranch,
      externalRepositoryId: repository.externalRepositoryId,
      fullName: repository.fullName,
      webUrl: repository.webUrl,
    });
    setKeyword("");
    setIsOpen(false);
  };

  if (value) {
    return (
      <div className="flex items-center gap-2 rounded-2xl bg-card py-1.5 pr-1.5 pl-4 text-sm">
        <span className="min-w-0 flex-1 leading-snug">
          {value.webUrl ? (
            <a
              className="inline-flex max-w-full items-center gap-1.5 rounded-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              href={value.webUrl}
              rel="noreferrer"
              target="_blank"
            >
              <span className="truncate">{value.fullName}</span>
              <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
            </a>
          ) : (
            <span className="block truncate font-medium">{value.fullName}</span>
          )}
          {value.defaultBranch ? (
            <span className="block truncate text-muted-foreground text-xs">
              默认分支 {value.defaultBranch}
            </span>
          ) : null}
        </span>
        <Button onClick={() => onChange(null)} type="button" variant="outline">
          更换
        </Button>
      </div>
    );
  }

  return (
    <div className="relative">
      <Input
        aria-invalid={invalid || undefined}
        autoComplete="off"
        id={id}
        ref={inputRef}
        value={keyword}
        disabled={!connection}
        placeholder={
          connection
            ? connection.provider === "gitlab"
              ? "搜索 GitLab 项目"
              : "搜索 GitHub 仓库"
            : "先选代码源"
        }
        onBlur={() => window.setTimeout(() => setIsOpen(false), 150)}
        onChange={(event) => {
          setKeyword(event.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
      />
      {shouldSearch ? (
        <div className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl bg-popover p-1 shadow-raise">
          {isFetching ? (
            <div className="flex h-10 items-center gap-2 px-3 text-muted-foreground text-sm">
              <LoaderCircle className="size-4 animate-spin" />
              搜索中
            </div>
          ) : null}
          {!isFetching && error ? (
            <div className="px-3 py-2 text-destructive text-sm">
              {error instanceof Error ? error.message : "没有搜到仓库，请检查代码源"}
            </div>
          ) : null}
          {!isFetching && !error && repositories.length === 0 ? (
            <div className="px-3 py-2 text-muted-foreground text-sm">没有找到，换个词试试</div>
          ) : null}
          {repositories.map((repository) => (
            <Button
              key={repository.externalRepositoryId}
              type="button"
              variant="ghost"
              className="h-auto w-full justify-start rounded-lg px-3 py-2 text-left font-normal hover:bg-hover"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => handleRepositorySelect(repository)}
            >
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 truncate font-medium text-foreground text-sm">
                  {repository.private ? (
                    <Lock className="size-3 shrink-0 text-muted-foreground" />
                  ) : null}
                  <span className="truncate">{repository.fullName}</span>
                </span>
                <span className="block truncate text-muted-foreground text-xs">
                  {[
                    repository.defaultBranch ? `默认分支 ${repository.defaultBranch}` : "",
                    repository.description ?? "",
                  ]
                    .filter(Boolean)
                    .join(" · ") || "无描述"}
                </span>
              </span>
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
