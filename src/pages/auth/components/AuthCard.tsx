import type { ReactNode } from "react";

/** 登录前的页面：居中一张白色卡片，上面是标志和标题。 */
export function AuthCard({
  children,
  description,
  title,
}: {
  children?: ReactNode;
  description?: ReactNode;
  title: string;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-8 text-foreground">
      <section className="w-full max-w-100 rounded-panel bg-background p-6 sm:p-8">
        <span className="flex size-10 items-center justify-center rounded-lg bg-primary font-semibold text-base text-primary-foreground">
          F
        </span>
        <h1 className="m-0 mt-5 font-semibold text-2xl tracking-tight">{title}</h1>
        {description ? (
          <p className="m-0 mt-1.5 text-muted-foreground text-sm">{description}</p>
        ) : null}
        {children ? <div className="mt-6">{children}</div> : null}
      </section>
    </main>
  );
}
