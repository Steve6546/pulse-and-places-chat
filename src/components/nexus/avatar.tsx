import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Avatar({
  name,
  url,
  size = 36,
  online,
  showPresence = false,
  className,
  rounded = "full",
}: {
  name: string;
  url?: string | null | undefined;
  size?: number | undefined;
  online?: boolean | undefined;
  showPresence?: boolean | undefined;
  className?: string | undefined;
  rounded?: "full" | "xl" | "2xl" | undefined;
}) {
  const radius =
    rounded === "full" ? "rounded-full" : rounded === "xl" ? "rounded-xl" : "rounded-2xl";
  return (
    <span
      className={cn("relative inline-flex shrink-0 select-none", className)}
      style={{ width: size, height: size }}
    >
      {url ? (
        <img
          src={url}
          alt={name}
          width={size}
          height={size}
          loading="lazy"
          className={cn("size-full object-cover", radius)}
        />
      ) : (
        <span
          className={cn(
            "grid size-full place-items-center bg-elevated font-semibold text-foreground/90",
            radius,
          )}
          style={{ fontSize: Math.max(10, Math.round(size * 0.34)) }}
        >
          {initials(name)}
        </span>
      )}
      {showPresence && (
        <span
          className={cn(
            "absolute -bottom-0.5 -end-0.5 size-3 rounded-full border-2 border-background",
            online ? "bg-success" : "bg-muted-foreground/60",
          )}
        />
      )}
    </span>
  );
}
