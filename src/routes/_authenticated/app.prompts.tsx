import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  BookOpen,
  Copy,
  History,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Send,
  Share2,
  Star,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Markdown } from "@/components/nexus/markdown";
import { LibraryTabs } from "@/components/layout/library-tabs";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { channelsQuery, promptsQuery, serversQuery, threadsQuery } from "@/hooks/use-chat";
import {
  createPrompt,
  deletePrompt,
  listPromptVersions,
  restorePromptVersion,
  sendMessage,
  sharePrompt,
  togglePromptFavorite,
  updatePrompt,
} from "@/lib/chat-api";
import { copyToClipboard, downloadTextFile, MAX_CLIPBOARD_CHARS } from "@/lib/message-composer";
import type { PromptRow, PromptVersion } from "@/lib/nexus-types";
import { formatMessageTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/prompts")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    new?: string | undefined;
    prompt?: string | undefined;
    favorite?: string | undefined;
    tag?: string | undefined;
  } => {
    const clean = (value: unknown) => {
      if (typeof value === "number" || typeof value === "boolean") return String(value);
      if (typeof value !== "string") return undefined;
      return value.replace(/^"|"$/g, "");
    };
    return {
      new: clean(search["new"]),
      prompt: clean(search["prompt"]),
      favorite: clean(search["favorite"]),
      tag: clean(search["tag"]),
    };
  },
  component: PromptsPage,
});

function PromptEditorDialog({
  open,
  onOpenChange,
  prompt,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prompt: PromptRow | null;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");
  const [favorite, setFavorite] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(prompt?.title ?? "");
    setDescription(prompt?.description ?? "");
    setContent(prompt?.content ?? "");
    setTags((prompt?.tags ?? []).join(", "));
    setFavorite(prompt?.is_favorite ?? false);
  }, [open, prompt]);

  const save = useMutation({
    mutationFn: async () => {
      const tagList = tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 20);
      if (prompt) {
        await updatePrompt(prompt.id, {
          title: title.trim() || t("Untitled prompt"),
          description,
          content,
          tags: tagList,
          is_favorite: favorite,
        });
      } else {
        const created = await createPrompt({
          title: title.trim() || t("Untitled prompt"),
          description,
          content,
          tags: tagList,
        });
        if (favorite) await togglePromptFavorite(created.id, true);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["prompts"] });
      onOpenChange(false);
      toast.success(t("Prompt saved"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90dvh] flex-col sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{prompt ? t("Edit") : t("New prompt")}</DialogTitle>
          <DialogDescription>{t("Prompts")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
            <div className="grid gap-1.5">
              <Label htmlFor="prompt-title">{t("Title")}</Label>
              <Input
                id="prompt-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={160}
                placeholder={t("Untitled prompt")}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="prompt-tags">{t("Tags")}</Label>
              <Input
                id="prompt-tags"
                value={tags}
                onChange={(event) => setTags(event.target.value)}
                placeholder="roblox, agent"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="prompt-description">{t("Description")}</Label>
            <Input
              id="prompt-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={280}
            />
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
            <span className="text-xs font-medium">{t("Favorite prompts")}</span>
            <Switch checked={favorite} onCheckedChange={setFavorite} />
          </div>
          <div className="grid min-h-0 flex-1 gap-1.5">
            <Label htmlFor="prompt-content">{t("Content")}</Label>
            <Textarea
              id="prompt-content"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              className="nexus-scroll min-h-0 flex-1 resize-none font-mono text-xs leading-6"
              placeholder={t("Write your first prompt")}
            />
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
            <p className="text-[11px] text-muted-foreground">
              {content.length.toLocaleString()} {t("Characters")}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t("Cancel")}
              </Button>
              <Button disabled={save.isPending}>{save.isPending ? t("Saving…") : t("Save")}</Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ShareDialog({
  prompt,
  open,
  onOpenChange,
}: {
  prompt: PromptRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const [username, setUsername] = useState("");
  const share = useMutation({
    mutationFn: () => sharePrompt(prompt?.id ?? "", username),
    onSuccess: () => {
      setUsername("");
      onOpenChange(false);
      toast.success(t("Prompt shared"));
    },
    onError: () => toast.error(t("Search by username")),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("Share prompt")}</DialogTitle>
          <DialogDescription>{prompt?.title}</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (username.trim()) share.mutate();
          }}
          className="grid gap-3"
        >
          <Input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder={t("Search by username")}
            dir="ltr"
          />
          <Button disabled={share.isPending}>
            <Share2 className="size-4" /> {t("Share prompt")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SendPromptDialog({
  prompt,
  open,
  onOpenChange,
}: {
  prompt: PromptRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const { data: threads = [] } = useQuery({ ...threadsQuery(), enabled: open });
  const { data: servers = [] } = useQuery({ ...serversQuery(), enabled: open });
  const [mode, setMode] = useState<"dm" | "channel">("dm");
  const [threadId, setThreadId] = useState("");
  const [serverId, setServerId] = useState("");
  const { data: channels = [] } = useQuery({
    ...channelsQuery(serverId),
    enabled: open && Boolean(serverId),
  });
  const [channelId, setChannelId] = useState("");

  const send = useMutation({
    mutationFn: () =>
      sendMessage({
        roomId: mode === "dm" ? threadId : channelId,
        direct: mode === "dm",
        content: prompt?.content ?? "",
        attachments: [],
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["messages"] });
      onOpenChange(false);
      toast.success(t("Send"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("Send to chat")}</DialogTitle>
          <DialogDescription>{prompt?.title}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={mode === "dm" ? "default" : "outline"}
              onClick={() => setMode("dm")}
            >
              {t("Direct messages")}
            </Button>
            <Button
              type="button"
              variant={mode === "channel" ? "default" : "outline"}
              onClick={() => setMode("channel")}
            >
              {t("Channels")}
            </Button>
          </div>
          {mode === "dm" ? (
            <Select value={threadId} onValueChange={setThreadId}>
              <SelectTrigger>
                <SelectValue placeholder={t("Select a conversation")} />
              </SelectTrigger>
              <SelectContent>
                {threads.map((thread) => (
                  <SelectItem key={thread.conversationId} value={thread.conversationId}>
                    {thread.peer.display_name || thread.peer.username}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <>
              <Select
                value={serverId}
                onValueChange={(value) => {
                  setServerId(value);
                  setChannelId("");
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t("Select a server")} />
                </SelectTrigger>
                <SelectContent>
                  {servers.map((server) => (
                    <SelectItem key={server.id} value={server.id}>
                      {server.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={channelId} onValueChange={setChannelId}>
                <SelectTrigger>
                  <SelectValue placeholder={t("Choose a channel")} />
                </SelectTrigger>
                <SelectContent>
                  {channels.map((channel) => (
                    <SelectItem key={channel.id} value={channel.id}>
                      {channel.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          )}
          <Button
            disabled={send.isPending || (mode === "dm" ? !threadId : !channelId)}
            onClick={() => send.mutate()}
          >
            <Send className="size-4" /> {t("Send")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function VersionsDialog({
  prompt,
  open,
  onOpenChange,
}: {
  prompt: PromptRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const { data: versions = [] } = useQuery({
    queryKey: ["prompt-versions", prompt?.id],
    queryFn: () => listPromptVersions(prompt?.id ?? ""),
    enabled: open && Boolean(prompt),
  });
  const restore = useMutation({
    mutationFn: (version: PromptVersion) => restorePromptVersion(prompt?.id ?? "", version),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["prompts"] });
      onOpenChange(false);
      toast.success(t("Restore"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("Version history")}</DialogTitle>
          <DialogDescription>{prompt?.title}</DialogDescription>
        </DialogHeader>
        <div className="nexus-scroll max-h-[60dvh] space-y-2 overflow-y-auto">
          {versions.length === 0 && (
            <p className="text-xs text-muted-foreground">{t("No results")}</p>
          )}
          {versions.map((version) => (
            <div key={version.id} className="rounded-lg border border-border bg-panel p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-medium">{version.title}</p>
                <span className="shrink-0 text-[10px] text-muted-foreground">
                  {formatMessageTime(version.created_at)}
                </span>
              </div>
              <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[10px] text-muted-foreground">
                {version.content}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-2 h-7 text-[10px]"
                onClick={() => restore.mutate(version)}
              >
                {t("Restore")}
              </Button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PromptsPage() {
  const t = useT();
  const queryClient = useQueryClient();
  const search = Route.useSearch();
  const { data: prompts = [] } = useQuery(promptsQuery());
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<PromptRow | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [viewing, setViewing] = useState<PromptRow | null>(null);

  useEffect(() => {
    if (search.new) {
      setEditing(null);
      setEditorOpen(true);
    } else if (search.prompt) {
      const found = prompts.find((prompt) => prompt.id === search.prompt);
      if (found) setViewing(found);
    }
  }, [search.new, search.prompt, prompts]);

  useEffect(() => {
    setFavoritesOnly(search.favorite === "1");
    setTag(search.tag ?? "all");
  }, [search.favorite, search.tag]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const prompt of prompts) for (const value of prompt.tags) set.add(value);
    return [...set].sort();
  }, [prompts]);

  const filtered = prompts.filter((prompt) => {
    if (favoritesOnly && !prompt.is_favorite) return false;
    if (tag !== "all" && !prompt.tags.includes(tag)) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      prompt.title.toLowerCase().includes(q) ||
      prompt.content.toLowerCase().includes(q) ||
      prompt.description.toLowerCase().includes(q) ||
      prompt.tags.some((value) => value.toLowerCase().includes(q))
    );
  });

  const favorite = useMutation({
    mutationFn: (prompt: PromptRow) => togglePromptFavorite(prompt.id, !prompt.is_favorite),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["prompts"] }),
    onError: () => toast.error(t("Something went wrong")),
  });

  const remove = useMutation({
    mutationFn: deletePrompt,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["prompts"] });
      setViewing(null);
      toast.success(t("Deleted"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  return (
    <div className="nexus-scroll h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-6xl p-4 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{t("Prompt Workspace")}</h1>
            <p className="text-xs text-muted-foreground">
              {prompts.length} {t("Prompts")} · {allTags.length} {t("Tags")}
            </p>
          </div>
          <Button
            onClick={() => {
              setEditing(null);
              setEditorOpen(true);
            }}
          >
            <Plus className="size-4" /> {t("New prompt")}
          </Button>
        </div>

        <LibraryTabs active="prompts" />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute inset-y-0 start-2.5 my-auto size-3.5 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Search prompts")}
              className="h-9 bg-card ps-8 text-xs"
            />
          </div>
          <Button
            variant={favoritesOnly ? "default" : "outline"}
            size="sm"
            className="h-9"
            onClick={() => setFavoritesOnly((current) => !current)}
          >
            <Star className={cn("size-3.5", favoritesOnly && "fill-current")} />
            {t("Favorite prompts")}
          </Button>
          <Select value={tag} onValueChange={setTag}>
            <SelectTrigger className="h-9 w-40 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("All tags")}</SelectItem>
              {allTags.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border p-12 text-center">
            <BookOpen className="mx-auto mb-3 size-8 text-muted-foreground" />
            <p className="text-sm font-medium">{t("No prompts yet")}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t("Write your first prompt")}</p>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((prompt) => (
              <article
                key={prompt.id}
                className="flex flex-col rounded-2xl border border-border bg-card p-4 transition-colors hover:border-foreground/25"
              >
                <div className="flex items-start gap-2">
                  <button className="min-w-0 flex-1 text-start" onClick={() => setViewing(prompt)}>
                    <h2 className="truncate text-sm font-semibold">{prompt.title}</h2>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                      {prompt.description || prompt.content}
                    </p>
                  </button>
                  <button
                    className="shrink-0 p-1 text-muted-foreground hover:text-foreground"
                    aria-label={t("Favorite prompts")}
                    onClick={() => favorite.mutate(prompt)}
                  >
                    <Star
                      className={cn(
                        "size-3.5",
                        prompt.is_favorite && "fill-current text-foreground",
                      )}
                    />
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {prompt.tags.slice(0, 4).map((value) => (
                    <span
                      key={value}
                      className="rounded-full border border-border px-1.5 py-0.5 text-[9px] text-muted-foreground"
                    >
                      {value}
                    </span>
                  ))}
                </div>
                <pre className="mt-2 line-clamp-4 whitespace-pre-wrap font-mono text-[10px] leading-4 text-muted-foreground">
                  {prompt.content.slice(0, 320)}
                </pre>
                <div className="mt-3 flex items-center gap-1 border-t border-border pt-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[10px]"
                    onClick={() => {
                      if (prompt.content.length > MAX_CLIPBOARD_CHARS) {
                        downloadTextFile(prompt.content, `nexus-prompt-${prompt.id}.txt`);
                        toast.success(t("Large text downloaded as a file"));
                        return;
                      }
                      void copyToClipboard(prompt.content).then(() => toast.success(t("Copied")));
                    }}
                  >
                    <Copy className="size-3" /> {t("Copy")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[10px]"
                    onClick={() => {
                      setViewing(prompt);
                      setSendOpen(true);
                    }}
                  >
                    <Send className="size-3" /> {t("Send")}
                  </Button>
                  <span className="ms-auto text-[9px] text-muted-foreground">
                    {formatMessageTime(prompt.updated_at)}
                  </span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                        aria-label={t("Menu")}
                      >
                        <MoreHorizontal className="size-3.5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onSelect={() => {
                          setEditing(prompt);
                          setEditorOpen(true);
                        }}
                      >
                        <Pencil className="size-4" /> {t("Edit")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => {
                          setViewing(prompt);
                          setShareOpen(true);
                        }}
                      >
                        <Share2 className="size-4" /> {t("Share prompt")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => {
                          setViewing(prompt);
                          setVersionsOpen(true);
                        }}
                      >
                        <History className="size-4" /> {t("Version history")}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onSelect={() => remove.mutate(prompt.id)}
                      >
                        <Trash2 className="size-4" /> {t("Delete")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <PromptEditorDialog open={editorOpen} onOpenChange={setEditorOpen} prompt={editing} />
      <ShareDialog prompt={viewing} open={shareOpen} onOpenChange={setShareOpen} />
      <SendPromptDialog prompt={viewing} open={sendOpen} onOpenChange={setSendOpen} />
      <VersionsDialog prompt={viewing} open={versionsOpen} onOpenChange={setVersionsOpen} />

      <Dialog
        open={Boolean(viewing) && !shareOpen && !sendOpen && !versionsOpen}
        onOpenChange={(open) => !open && setViewing(null)}
      >
        <DialogContent className="flex h-[85dvh] flex-col sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{viewing?.title}</DialogTitle>
            <DialogDescription>
              {viewing?.tags.join(" · ")} · {viewing?.content.length.toLocaleString()}{" "}
              {t("Characters")}
            </DialogDescription>
          </DialogHeader>
          <div className="nexus-scroll min-h-0 flex-1 overflow-y-auto rounded-xl border border-border bg-panel p-4">
            <Markdown text={viewing?.content ?? ""} />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                const content = viewing?.content ?? "";
                if (content.length > MAX_CLIPBOARD_CHARS) {
                  downloadTextFile(content, `nexus-prompt-${viewing?.id ?? "prompt"}.txt`);
                  toast.success(t("Large text downloaded as a file"));
                  return;
                }
                void copyToClipboard(content).then(() => toast.success(t("Copied")));
              }}
            >
              <Copy className="size-4" /> {t("Copy")}
            </Button>
            <Button
              onClick={() => {
                setEditing(viewing);
                setViewing(null);
                setEditorOpen(true);
              }}
            >
              <Pencil className="size-4" /> {t("Edit")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
