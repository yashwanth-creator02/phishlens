import * as React from "react";
import {
  MinusIcon,
  TrendingUpIcon,
  ArrowUpIcon,
  ChevronUpIcon,
  TrendingDownIcon,
  ArrowDownIcon,
  ChevronDownIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

type DeltaIconVariant = "default" | "trend" | "arrow" | "triangle";
type DeltaVariant = "default" | "badge";

type DeltaContextValue = {
  value: number;
};

const DeltaContext = React.createContext<DeltaContextValue | null>(null);

function useDeltaValue() {
  const context = React.useContext(DeltaContext);
  if (!context) {
    throw new Error(
      "DeltaIcon and DeltaValue must be used inside a `Delta` component.",
    );
  }
  return context.value;
}

function Delta({
  className,
  value,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & {
  value: number;
  variant?: DeltaVariant;
}) {
  return (
    <DeltaContext.Provider value={{ value }}>
      {variant === "badge" ? (
        <Badge
          className={cn(
            "gap-1 border-none tabular-nums [&_svg]:size-4 [&_svg]:shrink-0",
            value > 0
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : value < 0
                ? "bg-red-500/10 text-red-600 dark:text-red-400"
                : "bg-muted text-muted-foreground",
            className,
          )}
          data-slot="delta"
          variant="secondary"
          {...(props as React.ComponentProps<typeof Badge>)}
        />
      ) : (
        <div
          className={cn(
            "inline-flex items-center gap-1 text-muted-foreground tabular-nums",
            "[&_svg]:size-3 [&_svg]:shrink-0",
            value > 0 ? "text-emerald-600 dark:text-emerald-400" : "",
            value < 0 ? "text-rose-600 dark:text-rose-400" : "",
            className,
          )}
          data-slot="delta"
          {...props}
        />
      )}
    </DeltaContext.Provider>
  );
}

function DeltaIcon({
  variant = "default",
  className,
  ...props
}: Omit<React.ComponentProps<"svg">, "fill"> & {
  variant?: DeltaIconVariant;
}) {
  const resolvedValue = useDeltaValue();
  const slotProps = { "data-slot": "delta-icon" as const };

  if (!resolvedValue || resolvedValue === 0) {
    return <MinusIcon {...slotProps} className={className} {...props} />;
  }

  if (variant === "triangle") {
    return (
      <svg
        {...slotProps}
        aria-hidden="true"
        className={className}
        fill="currentColor"
        viewBox="0 0 10 8"
        {...props}
      >
        {resolvedValue < 0 ? (
          <path d="M0 0h10L5 8z" />
        ) : (
          <path d="M5 0 10 8H0z" />
        )}
      </svg>
    );
  }

  if (resolvedValue > 0) {
    if (variant === "trend") {
      return <TrendingUpIcon {...slotProps} className={className} {...props} />;
    }
    if (variant === "arrow") {
      return <ArrowUpIcon {...slotProps} className={className} {...props} />;
    }
    return <ChevronUpIcon {...slotProps} className={className} {...props} />;
  }

  if (variant === "trend") {
    return <TrendingDownIcon {...slotProps} className={className} {...props} />;
  }
  if (variant === "arrow") {
    return <ArrowDownIcon {...slotProps} className={className} {...props} />;
  }
  return <ChevronDownIcon {...slotProps} className={className} {...props} />;
}

function DeltaValue({
  className,
  precision = 1,
  suffix = "%",
  absolute = true,
  ...props
}: React.ComponentProps<"span"> & {
  precision?: number;
  suffix?: string;
  absolute?: boolean;
}) {
  const resolvedValue = useDeltaValue();
  const formattedValue = (
    absolute ? Math.abs(resolvedValue) : resolvedValue
  ).toFixed(precision);

  return (
    <span
      className={cn("tabular-nums", className)}
      data-slot="delta-value"
      {...props}
    >
      {formattedValue}
      {suffix}
    </span>
  );
}

export { Delta, DeltaIcon, DeltaValue };
