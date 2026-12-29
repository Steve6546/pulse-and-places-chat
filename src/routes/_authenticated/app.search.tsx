import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, FileText, Hash, Search as SearchIcon, UserRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/nexus/avatar";
import { LibraryTabs } from "@/components/layout/library-tabs";
import { Input } from "@/components/ui/input";
import { searchEverything } from "@/lib/chat-api";
import type { SearchHit } from "@/lib/nexus-types";
import { formatMessageTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/search")({
  component: SearchPage,
});

const KINDS = [
  { value: "all", label: "All" },
  { value: "person", label: "People" },
  { value: "message", label: "Messages" },
  { value: "channel", label: "Channels" },
  { value: "prompt", label: "Prompts" },
  { value: "file", label: "Files" },
] as const;

function iconFor(hit: SearchHit) {
  if (hit.kind === "person") return UserRound;
  if (hit.kind === "channel") return Hash;
  if (hit.kind === "prompt") return BookOpen;
  if (hit.kind === "file") return FileText;
  return SearchIcon;
}

function SearchPage() {
  const t = useT();
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<(typeof KINDS)[number]["value"]>("all");

  useEffect(() => {
    const timer = setTimeout(() => setQuery(input.trim()), 280);
    return () => clearTimeout(timer);
  }, [input]);

  const {
    data: hits = [],
    isPending,
    isError,
  } = useQuery({
    queryKey: ["search", query],
    queryFn: () => searchEverything(query),
    enabled: query.length >= 2,
  });

  const filtered = useMemo(
    () => (kind === "all" ? hits : hits.filter((hit) => hit.kind === kind)),
    [hits, kind],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, SearchHit[]>();
    for (const hit of filtered) {
      const list = map.get(hit.kind) ?? [];
      list.push(hit);
      map.set(hit.kind, list);
    }
    return map;
  }, [filtered]);

  return (
    <div className="nexus-scroll h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl p-4 sm:p-7">
        <h1 className="text-xl font-bold">{t("Search")}</h1>
        <p className="text-xs text-muted-foreground">{t("Search people, messages, channels…")}</p>

        <div className="mt-4">
          <LibraryTabs active="search" />
        </div>

        <div className="relative mt-4">
          <SearchIcon className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" />
          <Input
            autoFocus
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={t("Search people, messages, channels…")}
            className="h-11 bg-card ps-9 text-sm"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {KINDS.map((entry) => (
            <button
              key={entry.value}
              onClick={() => setKind(entry.value)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                kind === entry.value
                  ? "border-foreground/50 bg-foreground/10 text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {t(entry.label)}
            </button>
          ))}
        </div>

        <div className="mt-5">
          {query.length < 2 ? (
            <div className="rounded-2xl border border-dashed border-border p-12 text-center">
              <SearchIcon className="mx-auto mb-3 size-8 text-muted-foreground" />
              <p className="text-sm font-medium">{t("Search NEXUS")}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("Search people, messages, channels…")}
              </p>
            </div>
          ) : isPending ? (
            <p className="text-xs text-muted-foreground">{t("Searching…")}</p>
          ) : isError ? (
            <p className="text-xs text-destructive">{t("Something went wrong")}</p>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center">
              <p className="text-sm font-medium">{t("No results")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t("Try again")}</p>
            </div>
          ) : (
            <div className="space-y-5">
              {[...grouped.entries()].map(([groupKind, list]) => (
                <section key={groupKind}>
                  <h2 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {t(
                      groupKind === "person"
                        ? "People"
                        : groupKind === "channel"
                          ? "Channels"
                          : groupKind === "prompt"
                            ? "Prompts"
                            : groupKind === "file"
                              ? "Files"
                              : "Messages",
                    )}
                  </h2>
                  <div className="space-y-0.5">
                    {list.map((hit) => {
                      const Icon = iconFor(hit);
                      return (
                        <a
                          key={`${hit.kind}-${hit.id}`}
                          href={hit.href}
                          className="flex items-center gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-accent/60"
                        >
                          {hit.kind === "person" ? (
                            <Avatar name={hit.title} url={hit.avatar_url} size={32} />
                          ) : (
                            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-elevated text-muted-foreground">
                              <Icon className="size-4" />
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{hit.title}</span>
                            {hit.subtitle && (
                              <span className="block truncate text-[11px] text-muted-foreground">
                                {hit.subtitle}
                              </span>
                            )}
                          </span>
                          {hit.created_at && (
                            <span className="shrink-0 text-[10px] text-muted-foreground">
                              {formatMessageTime(hit.created_at)}
                            </span>
                          )}
                        </a>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
