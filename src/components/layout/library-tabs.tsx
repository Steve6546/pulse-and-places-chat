import { Link } from "@tanstack/react-router";
import { BookOpen, Bookmark, Files, Search } from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "prompts", to: "/app/prompts", icon: BookOpen, label: "Prompts" },
  { key: "saved", to: "/app/saved", icon: Bookmark, label: "Saved" },
  { key: "files", to: "/app/files", icon: Files, label: "Files" },
  { key: "search", to: "/app/search", icon: Search, label: "Search" },
] as const;

export function LibraryTabs({ active }: { active: (typeof TABS)[number]["key"] }) {
  const t = useT();
  return (
    <nav className="mb-4 flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1">
      {TABS.map(({ key, to, icon: Icon, label }) => (
        <Link
          key={key}
          to={to}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors",
            active === key
              ? "bg-accent font-medium text-foreground"
              : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
          )}
        >
          <Icon className="size-3.5" />
          {t(label)}
        </Link>
      ))}
    </nav>
  );
}
