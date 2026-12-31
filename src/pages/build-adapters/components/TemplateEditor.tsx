import { useRef } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import type { BuildAdapterTemplateError } from "../types";
import { formatTemplateLocation } from "../utils";

/** 等宽多行编辑框：左边的行号随内容增长，出错的行标红，可以一键跳到那一行。 */
export function TemplateEditor({
  error,
  field,
  id,
  minRows = 6,
  readOnly = false,
  value,
}: {
  error?: BuildAdapterTemplateError | null;
  field: UseFormRegisterReturn;
  id: string;
  minRows?: number;
  readOnly?: boolean;
  value: string;
}) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lineCount = Math.max(minRows, value.split("\n").length);
  const errorLine = error?.line ?? 0;

  const focusLine = (line: number) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const lines = textarea.value.split("\n");
    const start = lines.slice(0, line - 1).reduce((total, item) => total + item.length + 1, 0);
    textarea.focus();
    textarea.setSelectionRange(start, start + (lines[line - 1]?.length ?? 0));
    textarea.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="space-y-2">
      <div
        className={cn(
          "flex overflow-hidden rounded-2xl bg-card font-mono text-base leading-6 focus-within:ring-2 focus-within:ring-ring md:text-sm md:leading-6",
          error && "ring-1 ring-destructive",
        )}
      >
        <div
          aria-hidden="true"
          className="shrink-0 select-none py-3 pr-1 pl-3 text-right text-muted-foreground max-md:text-xs max-md:leading-6"
        >
          {Array.from({ length: lineCount }, (_, index) => index + 1).map((line) => (
            <div
              className={cn(
                "rounded-sm px-1",
                line === errorLine && "bg-destructive-soft font-medium text-destructive",
              )}
              key={line}
            >
              {line}
            </div>
          ))}
        </div>
        <Textarea
          {...field}
          aria-invalid={error ? true : undefined}
          className="field-sizing-fixed min-h-0 resize-none overflow-x-auto overflow-y-hidden rounded-none bg-transparent px-2 py-3 text-base leading-6 focus-visible:ring-0 aria-invalid:ring-0 md:text-sm md:leading-6"
          id={id}
          readOnly={readOnly}
          ref={(element) => {
            field.ref(element);
            textareaRef.current = element;
          }}
          rows={lineCount}
          spellCheck={false}
          wrap="off"
        />
      </div>
      {error ? (
        <Alert
          action={
            error.line > 0 ? (
              <Button onClick={() => focusLine(error.line)} type="button" variant="outline">
                跳到第 {error.line} 行
              </Button>
            ) : null
          }
          variant="danger"
        >
          <span className="[overflow-wrap:anywhere]">
            {formatTemplateLocation(error)}：{error.message}
          </span>
        </Alert>
      ) : null}
    </div>
  );
}
