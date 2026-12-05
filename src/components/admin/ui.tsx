import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import type { ComponentProps, ReactNode } from "react";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap",
  {
    variants: {
      variant: {
        primary: "bg-ink text-ivory hover:bg-ink-soft",
        signal: "bg-signal text-ink hover:brightness-95",
        outline: "border border-line bg-white text-ink hover:border-ink",
        ghost: "text-ink hover:bg-ivory",
        danger: "bg-danger text-white hover:brightness-110",
      },
      size: { sm: "h-9 px-4 text-sm", md: "h-11 px-5 text-sm", lg: "h-12 px-6 text-[15px]" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export function Button({ className, variant, size, ...props }: ComponentProps<"button"> & VariantProps<typeof buttonStyles>) {
  return <button className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}

const fieldBase = "w-full rounded-lg border border-line bg-white px-3.5 text-[15px] text-ink placeholder:text-stone transition focus:border-ink focus:outline-none focus:ring-2 focus:ring-signal/40 disabled:bg-ivory";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(fieldBase, "h-11", className)} {...props} />;
}
export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(fieldBase, "min-h-28 py-3 leading-relaxed", className)} {...props} />;
}
export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(fieldBase, "h-11 pr-8", className)} {...props} />;
}

/** Label + control + optional hint/error, stacked. */
export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] font-semibold text-ink">{label}</label>
      {children}
      {error ? <p className="text-[13px] text-danger">{error}</p> : hint ? <p className="text-[13px] text-muted">{hint}</p> : null}
    </div>
  );
}

export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("min-w-0 rounded-2xl border border-line bg-white", className)} {...props} />;
}

export function CardHeader({ title, action, description }: { title: string; action?: ReactNode; description?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
      <div>
        <h2 className="font-display text-[17px] font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-1.5 [&>a]:inline-flex [&>a]:items-center [&>a]:gap-1.5 [&>a]:rounded-full [&>a]:px-3 [&>a]:py-1.5 [&>a]:text-[13px] [&>a]:font-semibold [&>a]:ring-1 [&>a]:ring-line [&>a]:transition [&>a:hover]:bg-paper [&>a:hover]:ring-ink [&>a]:no-underline">{action}</div>}
    </div>
  );
}

const badgeTones = {
  neutral: "bg-ivory text-ink",
  signal: "bg-signal/25 text-ink ring-1 ring-inset ring-signal",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-danger/10 text-danger",
  info: "bg-info/10 text-info",
  muted: "bg-ivory-deep/70 text-muted",
} as const;
export type BadgeTone = keyof typeof badgeTones;

export function Badge({ tone = "neutral", children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold", badgeTones[tone], className)}>{children}</span>;
}

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: string; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <div className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">{eyebrow}</div>}
        <h1 className="font-display text-3xl font-light tracking-[-0.03em] md:text-[40px] md:leading-[1.05]">{title}</h1>
        {description && <p className="mt-2 max-w-3xl text-[15px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="grid place-items-center px-6 py-8 text-center">
      {icon && <div className="mb-2.5 grid size-10 place-items-center rounded-full bg-ivory text-muted [&_svg]:size-5">{icon}</div>}
      <p className="font-display text-base font-semibold tracking-tight">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-muted">{children}</div>}
    </div>
  );
}

const alertTones = {
  info: "border-info/25 bg-info/5 text-info",
  success: "border-success/25 bg-success/5 text-success",
  danger: "border-danger/25 bg-danger/5 text-danger",
  warning: "border-warning/25 bg-warning/5 text-warning",
} as const;

export function Alert({ tone = "info", children, className }: { tone?: keyof typeof alertTones; children: ReactNode; className?: string }) {
  return <div role={tone === "danger" ? "alert" : "status"} className={cn("rounded-xl border px-4 py-3 text-sm", alertTones[tone], className)}>{children}</div>;
}
