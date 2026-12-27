import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "grid size-10 place-items-center rounded-2xl bg-gradient-brand shadow-glow ring-2 ring-primary/20",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5 text-primary-foreground"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 12h4l2-6 4 12 2-6h6" />
      </svg>
    </div>
  );
}
