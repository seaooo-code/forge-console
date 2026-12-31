import { LoaderCircle } from "lucide-react";
import { type Ref, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type OwnerSearchUser = {
  avatarUrl: string;
  email: string;
  id: string;
  name: string;
};

type OwnerPickerProps<TUser extends OwnerSearchUser> = {
  className?: string;
  id?: string;
  inputName?: string;
  inputRef?: Ref<HTMLInputElement>;
  invalid?: boolean;
  onBlur?: () => void;
  onChange: (value: string) => void;
  onSelect?: (user: TUser) => void;
  placeholder?: string;
  searchUsers: (query: string) => Promise<TUser[]>;
  value: string;
};

export function OwnerPicker<TUser extends OwnerSearchUser>({
  className,
  id,
  inputName,
  inputRef,
  invalid,
  onBlur,
  onChange,
  onSelect,
  placeholder = "搜索负责人姓名、邮箱或账号",
  searchUsers,
  value,
}: OwnerPickerProps<TUser>) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedOwner, setSelectedOwner] = useState<TUser | null>(null);
  const [users, setUsers] = useState<TUser[]>([]);

  useEffect(() => {
    if (selectedOwner && getOwnerDisplayName(selectedOwner) !== value) {
      setSelectedOwner(null);
    }
  }, [selectedOwner, value]);

  useEffect(() => {
    const query = value.trim();
    if (!isOpen || selectedOwner || !query) {
      setUsers([]);
      setIsLoading(false);
      return;
    }

    let disposed = false;
    setIsLoading(true);
    const handle = window.setTimeout(() => {
      void searchUsers(query)
        .then((nextUsers) => {
          if (!disposed) {
            setUsers(nextUsers);
          }
        })
        .catch(() => {
          if (!disposed) {
            setUsers([]);
          }
        })
        .finally(() => {
          if (!disposed) {
            setIsLoading(false);
          }
        });
    }, 280);

    return () => {
      disposed = true;
      window.clearTimeout(handle);
    };
  }, [isOpen, searchUsers, selectedOwner, value]);

  const handleInputChange = (nextValue: string) => {
    setIsOpen(true);
    setSelectedOwner(null);
    onChange(nextValue);
  };

  const handleOwnerSelect = (user: TUser) => {
    const ownerName = getOwnerDisplayName(user);
    setIsOpen(false);
    setUsers([]);
    setSelectedOwner(user);
    onChange(ownerName);
    onSelect?.(user);
  };

  return (
    <div className={cn("relative", className)}>
      {selectedOwner ? (
        <Button
          type="button"
          variant="outline"
          className="h-10 w-full justify-start gap-2 pr-4 pl-2 font-normal"
          onClick={() => {
            setSelectedOwner(null);
            setIsOpen(true);
          }}
        >
          <OwnerAvatar user={selectedOwner} />
          <span className="min-w-0 truncate">{getOwnerDisplayName(selectedOwner)}</span>
        </Button>
      ) : (
        // 占位文字含“邮箱或账号”，会被 1Password 误认成登录框，标记后不再弹出填充菜单。
        <Input
          autoComplete="off"
          aria-invalid={invalid || undefined}
          data-1p-ignore
          id={id}
          name={inputName}
          ref={inputRef}
          value={value}
          placeholder={placeholder}
          onBlur={() => {
            onBlur?.();
            window.setTimeout(() => setIsOpen(false), 150);
          }}
          onChange={(event) => handleInputChange(event.target.value)}
          onFocus={() => setIsOpen(true)}
        />
      )}
      {isOpen && !selectedOwner ? (
        <OwnerSearchResults
          isLoading={isLoading}
          onSelect={handleOwnerSelect}
          query={value}
          users={users}
        />
      ) : null}
    </div>
  );
}

function OwnerSearchResults<TUser extends OwnerSearchUser>({
  isLoading,
  onSelect,
  query,
  users,
}: {
  isLoading: boolean;
  onSelect: (user: TUser) => void;
  query: string;
  users: TUser[];
}) {
  if (!query.trim()) {
    return null;
  }

  return (
    <div className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl bg-popover p-1 shadow-raise">
      {isLoading ? (
        <div className="flex h-10 items-center gap-2 px-3 text-muted-foreground text-sm">
          <LoaderCircle className="size-4 animate-spin" />
          搜索中
        </div>
      ) : null}
      {!isLoading && users.length === 0 ? (
        <div className="px-3 py-2 text-muted-foreground text-sm">未找到匹配人员</div>
      ) : null}
      {users.map((user) => (
        <Button
          key={getOwnerKey(user)}
          type="button"
          variant="ghost"
          className="h-auto w-full justify-start gap-3 rounded-lg px-3 py-2 text-left font-normal hover:bg-hover"
          onClick={() => onSelect(user)}
        >
          <OwnerAvatar user={user} className="size-8" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-foreground text-sm">
              {getOwnerDisplayName(user)}
            </span>
            {user.email ? (
              <span className="block truncate text-muted-foreground text-xs">{user.email}</span>
            ) : null}
          </span>
        </Button>
      ))}
    </div>
  );
}

function OwnerAvatar({
  className = "size-6",
  user,
}: {
  className?: string;
  user: OwnerSearchUser;
}) {
  if (user.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt={getOwnerDisplayName(user)}
        className={`${className} shrink-0 rounded-full object-cover`}
      />
    );
  }

  return (
    <span
      className={`${className} flex shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground text-xs`}
    >
      {getOwnerInitial(user)}
    </span>
  );
}

function getOwnerDisplayName(user: OwnerSearchUser) {
  return user.name;
}

function getOwnerInitial(user: OwnerSearchUser) {
  return getOwnerDisplayName(user).trim().slice(0, 1).toUpperCase();
}

function getOwnerKey(user: OwnerSearchUser) {
  return user.id;
}
