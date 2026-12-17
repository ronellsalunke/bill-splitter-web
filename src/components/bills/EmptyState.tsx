import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export const EmptyState = ({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) => (
  <div
    className={cn(
      "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center",
      className
    )}
  >
    <div className="bg-muted text-muted-foreground flex size-12 items-center justify-center rounded-full">
      {icon}
    </div>
    <div className="space-y-1">
      <h2 className="text-foreground text-base font-medium tracking-tight">
        {title}
      </h2>
      <p className="text-muted-foreground max-w-sm text-sm">{description}</p>
    </div>
    {action !== undefined && action !== null ? (
      <div className="pt-2">{action}</div>
    ) : null}
  </div>
);
