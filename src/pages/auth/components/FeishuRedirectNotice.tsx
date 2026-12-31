import { ExternalLink } from "lucide-react";

import { CopyableCode } from "@/components/common/CopyableCode";
import { Button } from "@/components/ui/button";

const feishuDeveloperConsoleUrl = "https://open.feishu.cn/app";

// 写成一个字符串，避免 JSX 换行在中文句子之间插入空格。
const explanation =
  "如果飞书提示“重定向 URL 有误”，是因为这个网站还没有加到飞书应用里。" +
  "请管理员在飞书开发者后台的“安全设置”里，把下面的地址加到重定向 URL，再重新登录。";

type FeishuRedirectNoticeProps = {
  /** 本次登录传给飞书的回调地址，需要加入飞书应用的重定向 URL 白名单。 */
  callbackUrl: string;
  onDismiss: () => void;
};

/**
 * 上一次登录发起后没有回到回调页，最常见的原因是当前域名不在飞书应用的重定向 URL 白名单里
 * （飞书页面提示「重定向 URL 有误」，错误码 20029）。前端读不到飞书的错误页，只能据此提示并给出要添加的地址。
 */
export function FeishuRedirectNotice({ callbackUrl, onDismiss }: FeishuRedirectNoticeProps) {
  return (
    <section className="mt-6 rounded-xl bg-card p-4 text-sm">
      <h2 className="m-0 font-semibold text-sm">上次登录没有完成？</h2>
      <p className="m-0 mt-1 text-muted-foreground">{explanation}</p>
      <CopyableCode className="mt-3" label="回调地址" value={callbackUrl} />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <a href={feishuDeveloperConsoleUrl} rel="noreferrer" target="_blank">
            <ExternalLink />
            打开飞书开发者后台
          </a>
        </Button>
        <Button onClick={onDismiss} type="button" variant="ghost">
          知道了
        </Button>
      </div>
    </section>
  );
}
