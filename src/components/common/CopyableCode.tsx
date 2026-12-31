import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CopyableCodeProps = {
  className?: string;
  /** 复制按钮的无障碍名称，例如“回调地址”，会拼成“复制回调地址”。 */
  label: string;
  /** 配置片段：原样保留换行和缩进，可以左右滑动。 */
  multiline?: boolean;
  /** 密钥：默认遮住，点按钮才显示。 */
  secret?: boolean;
  /** 展示并复制的文本，例如回调地址。 */
  value: string;
};

/** 等宽展示一段文本，右侧带复制按钮，复制成功后图标短暂变为对勾。 */
export function CopyableCode({
  className,
  label,
  multiline = false,
  secret = false,
  value,
}: CopyableCodeProps) {
  const [copied, setCopied] = useState(false);
  const [isVisible, setIsVisible] = useState(!secret);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <div
      className={cn(
        "flex min-w-0 gap-1 rounded-xl bg-background py-1 pr-1 pl-3.5",
        multiline ? "items-start" : "items-center",
        className,
      )}
    >
      <code
        className={cn(
          "min-w-0 flex-1 font-mono text-foreground text-sm",
          multiline ? "overflow-x-auto whitespace-pre py-2" : "py-1 [overflow-wrap:anywhere]",
        )}
      >
        {isVisible ? value : "•".repeat(Math.min(value.length, 20))}
      </code>
      {secret ? (
        <Button
          aria-label={isVisible ? `隐藏${label}` : `显示${label}`}
          onClick={() => setIsVisible((current) => !current)}
          size="icon"
          type="button"
          variant="ghost"
        >
          {isVisible ? <EyeOff /> : <Eye />}
        </Button>
      ) : null}
      <Button
        aria-label={`复制${label}`}
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(() => {
            setCopied(true);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => setCopied(false), 1500);
          });
        }}
        size="icon"
        type="button"
        variant="ghost"
      >
        {copied ? <Check className="text-success" /> : <Copy />}
      </Button>
    </div>
  );
}
