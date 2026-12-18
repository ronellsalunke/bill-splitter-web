import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon: ReactNode;
  message: string;
  action?: ReactNode;
  className?: string;
}

export const EmptyState = ({
  icon,
  message,
  action,
  className,
}: EmptyStateProps) => (
  <div
    className={cn(
      "flex flex-col items-center justify-center gap-3 px-6 py-20 text-center",
      className
    )}
  >
    <div className="text-muted-foreground opacity-50">{icon}</div>
    <p className="text-muted-foreground text-sm">{message}</p>
    {action !== undefined && action !== null ? (
      <div className="pt-2">{action}</div>
    ) : null}
  </div>
);
