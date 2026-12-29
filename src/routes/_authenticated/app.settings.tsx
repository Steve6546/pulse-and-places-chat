import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Camera, Download, Globe, LogOut, ShieldOff, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/nexus/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  blocksQuery,
  filesQuery,
  profileQuery,
  promptsQuery,
  savedQuery,
  threadsQuery,
} from "@/hooks/use-chat";
import {
  deleteStoredMedia,
  listMessages,
  purgeOldMessages,
  unblockUser,
  updateMyProfile,
  uploadProfileImage,
} from "@/lib/chat-api";
import { supabase } from "@/integrations/supabase/client";
import { validateAvatar } from "@/lib/message-rules";
import { useI18n, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const t = useT();
  const { language, setLanguage } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: me } = useSuspenseQuery(profileQuery());
  const { data: blocks = [] } = useQuery(blocksQuery());
  const { data: files = [] } = useQuery(filesQuery());
  const { data: prompts = [] } = useQuery(promptsQuery());
  const { data: saved = [] } = useQuery(savedQuery());
  const { data: threads = [] } = useQuery(threadsQuery());

  const [displayName, setDisplayName] = useState(me.display_name);
  const [username, setUsername] = useState(me.username);
  const [bio, setBio] = useState(me.bio);
  const [status, setStatus] = useState(me.status);
  const [privacy, setPrivacy] = useState(me.dm_privacy);
  const [accent, setAccent] = useState(me.accent ?? "#e4e4e7");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [animated, setAnimated] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [animatedPreview, setAnimatedPreview] = useState<string | null>(null);
  const [shortcut, setShortcut] = useState(() =>
    typeof window === "undefined"
      ? "enter"
      : (window.localStorage.getItem("nexus.sendShortcut") ?? "enter"),
  );
  const [retention, setRetention] = useState(() =>
    typeof window === "undefined" ? "90" : (window.localStorage.getItem("nexus.retention") ?? "90"),
  );
  const [purgeOpen, setPurgeOpen] = useState(false);
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const animatedInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!avatar) {
      setAvatarPreview(null);
      return;
    }
    const url = URL.createObjectURL(avatar);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatar]);
  useEffect(() => {
    if (!cover) {
      setCoverPreview(null);
      return;
    }
    const url = URL.createObjectURL(cover);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [cover]);
  useEffect(() => {
    if (!animated) {
      setAnimatedPreview(null);
      return;
    }
    const url = URL.createObjectURL(animated);
    setAnimatedPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [animated]);

  const save = useMutation({
    mutationFn: async () => {
      if (!/^[a-z0-9_]{3,24}$/.test(username.trim().toLowerCase())) {
        throw new Error("username");
      }
      const patch: Parameters<typeof updateMyProfile>[0] = {
        display_name: displayName.trim() || username,
        username: username.trim().toLowerCase(),
        bio,
        status,
        dm_privacy: privacy,
        accent,
      };
      if (avatar) {
        if (me.avatar_source?.startsWith("avatars:")) void deleteStoredMedia(me.avatar_source);
        patch.avatar_url = await uploadProfileImage(avatar, "avatar");
      }
      if (cover) {
        if (me.cover_source?.startsWith("avatars:")) void deleteStoredMedia(me.cover_source);
        patch.cover_url = await uploadProfileImage(cover, "cover");
      }
      if (animated) {
        if (me.animated_source?.startsWith("avatars:")) void deleteStoredMedia(me.animated_source);
        patch.animated_avatar_url = await uploadProfileImage(animated, "animated");
      }
      await updateMyProfile(patch);
    },
    onSuccess: async () => {
      setAvatar(null);
      setCover(null);
      setAnimated(null);
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      await queryClient.invalidateQueries({ queryKey: ["threads"] });
      toast.success(t("Save changes"));
    },
    onError: (error) =>
      toast.error(
        error instanceof Error && error.message === "username"
          ? t("Username must be 3–24 characters (a–z, 0–9, _)")
          : t("Something went wrong"),
      ),
  });

  const unblock = useMutation({
    mutationFn: unblockUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["blocks"] });
      toast.success(t("Unblocked"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const purge = useMutation({
    mutationFn: () => purgeOldMessages(Number(retention)),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["messages"] });
      await queryClient.invalidateQueries({ queryKey: ["threads"] });
      setPurgeOpen(false);
      toast.success(
        `${t("Deleted")}: ${(result.channel + result.direct).toLocaleString()} ${t("Messages")}`,
      );
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  async function exportBackup() {
    try {
      toast.success(t("Preparing backup…"));
      const conversations = await Promise.all(
        threads.slice(0, 40).map(async (thread) => ({
          conversationId: thread.conversationId,
          peer: thread.peer,
          messages: await listMessages(thread.conversationId, undefined, true),
        })),
      );
      const payload = {
        exportedAt: new Date().toISOString(),
        profile: me,
        servers: threads,
        prompts,
        saved,
        files: files.map((file) => ({
          file_name: file.file_name,
          mime_type: file.mime_type,
          size_bytes: file.size_bytes,
          created_at: file.created_at,
          url: file.url,
        })),
        conversations,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = href;
      anchor.download = `nexus-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(href), 5000);
    } catch {
      toast.error(t("Something went wrong"));
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  const storage = files.reduce((sum, file) => sum + file.size_bytes, 0);

  return (
    <div className="nexus-scroll h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-7">
        <div>
          <h1 className="text-xl font-bold">{t("Settings")}</h1>
          <p className="text-xs text-muted-foreground">{t("Preferences")}</p>
        </div>

        <section className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{t("Account")}</h2>
            <Link
              to="/app/u/$userId"
              params={{ userId: me.id }}
              className="text-[11px] text-muted-foreground hover:text-foreground"
            >
              {t("View profile")}
            </Link>
          </div>

          <div className="relative mt-3 overflow-hidden rounded-xl border border-border">
            <button
              type="button"
              onClick={() => coverInput.current?.click()}
              className="block h-28 w-full bg-elevated/40"
            >
              {coverPreview || me.cover_url ? (
                <img
                  src={coverPreview ?? me.cover_url ?? ""}
                  alt=""
                  className="size-full object-cover"
                />
              ) : (
                <span className="flex h-full items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <Camera className="size-4" /> {t("Change cover")}
                </span>
              )}
            </button>
            <div className="flex items-end gap-3 p-3">
              <button
                type="button"
                onClick={() => avatarInput.current?.click()}
                className="relative -mt-10 rounded-full border-4 border-card"
              >
                <Avatar
                  name={displayName || username}
                  url={avatarPreview ?? me.avatar_url}
                  size={64}
                />
                <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40 text-white opacity-0 transition-opacity hover:opacity-100">
                  <Camera className="size-4" />
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{displayName || username}</p>
                <p className="truncate text-[11px] text-muted-foreground" dir="ltr">
                  @{username}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8"
                onClick={() => animatedInput.current?.click()}
              >
                <Upload className="size-3.5" /> {t("GIF")}
              </Button>
            </div>
            {animatedPreview && (
              <img
                src={animatedPreview}
                alt=""
                className="absolute bottom-3 end-3 size-14 rounded-full border-2 border-card object-cover"
              />
            )}
            <input
              ref={avatarInput}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const error = validateAvatar(file);
                if (error) {
                  toast.error(error);
                  return;
                }
                setAvatar(file);
              }}
            />
            <input
              ref={coverInput}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const error = validateAvatar(file);
                if (error) {
                  toast.error(error);
                  return;
                }
                setCover(file);
              }}
            />
            <input
              ref={animatedInput}
              type="file"
              accept="image/gif"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const error = validateAvatar(file);
                if (error) {
                  toast.error(error);
                  return;
                }
                setAnimated(file);
              }}
            />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="display-name">{t("Display name")}</Label>
              <Input
                id="display-name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={40}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="username">{t("Username")}</Label>
              <Input
                id="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                maxLength={24}
                dir="ltr"
              />
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="bio">{t("Bio")}</Label>
              <Textarea
                id="bio"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                maxLength={160}
                rows={2}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="status">{t("Status")}</Label>
              <Input
                id="status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                maxLength={60}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t("Accent")}</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={accent}
                  onChange={(event) => setAccent(event.target.value)}
                  className="size-9 cursor-pointer rounded-lg border border-border bg-transparent"
                  aria-label={t("Accent")}
                />
                <span className="text-[11px] text-muted-foreground">{accent}</span>
              </div>
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button disabled={save.isPending} onClick={() => save.mutate()}>
              {save.isPending ? t("Saving…") : t("Save changes")}
            </Button>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">{t("Preferences")}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>{t("Language")}</Label>
              <Select value={language} onValueChange={(value) => setLanguage(value as "ar" | "en")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ar">العربية</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>{t("Send with")}</Label>
              <Select
                value={shortcut}
                onValueChange={(value) => {
                  setShortcut(value);
                  window.localStorage.setItem("nexus.sendShortcut", value);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="enter">Enter</SelectItem>
                  <SelectItem value="ctrl-enter">Ctrl / ⌘ + Enter</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">{t("Privacy")}</h2>
          <div className="mt-3 flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <p className="text-xs font-medium">{t("Who can message me")}</p>
              <p className="text-[10px] text-muted-foreground">{t("Privacy")}</p>
            </div>
            <Select value={privacy} onValueChange={setPrivacy}>
              <SelectTrigger className="h-8 w-40 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="everyone">{t("Everyone")}</SelectItem>
                <SelectItem value="friends">{t("Friends only")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="mt-3">
            <h3 className="mb-1.5 text-[11px] font-medium text-muted-foreground">{t("Blocked")}</h3>
            {blocks.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">{t("No blocked users")}</p>
            ) : (
              <div className="space-y-1">
                {blocks.map((row) => (
                  <div
                    key={row.blocked_id}
                    className="flex items-center gap-2 rounded-lg border border-border p-2"
                  >
                    <Avatar
                      name={row.blocked.display_name || row.blocked.username}
                      url={row.blocked.avatar_url}
                      size={26}
                    />
                    <span className="min-w-0 flex-1 truncate text-xs">
                      {row.blocked.display_name}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-[10px]"
                      onClick={() => unblock.mutate(row.blocked_id)}
                    >
                      <ShieldOff className="size-3" /> {t("Unblock")}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">{t("Data & storage")}</h2>
          <div className="mt-3 grid gap-2 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <span className="text-muted-foreground">{t("Storage used")}</span>
              <span className="font-medium">{(storage / 1024 / 1024).toFixed(2)} MB</span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
              <div>
                <p className="font-medium">{t("Download backup")}</p>
                <p className="text-[10px] text-muted-foreground">
                  {t("Export your profile, prompts, saved messages and recent conversations.")}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => void exportBackup()}>
                <Download className="size-3.5" /> {t("Download")}
              </Button>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{t("Retention")}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {t("Pinned and saved messages are always protected")}
                  </p>
                </div>
                <Select
                  value={retention}
                  onValueChange={(value) => {
                    setRetention(value);
                    window.localStorage.setItem("nexus.retention", value);
                  }}
                >
                  <SelectTrigger className="h-8 w-28 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="30">30 {t("Days")}</SelectItem>
                    <SelectItem value="90">90 {t("Days")}</SelectItem>
                    <SelectItem value="180">180 {t("Days")}</SelectItem>
                    <SelectItem value="365">365 {t("Days")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="mt-2 text-destructive"
                onClick={() => setPurgeOpen(true)}
              >
                <Trash2 className="size-3.5" /> {t("Delete old messages")}
              </Button>
              <p className="mt-1.5 text-[10px] text-muted-foreground">
                {t("Retention only applies when you enable it")}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">{t("Danger zone")}</h2>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <Link
              to="/app/u/$userId"
              params={{ userId: me.id }}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <Globe className="size-3.5" /> {t("Public profile")}
            </Link>
            <Button variant="outline" size="sm" onClick={() => void signOut()}>
              <LogOut className="size-3.5" /> {t("Sign out")}
            </Button>
          </div>
        </section>
      </div>

      <Dialog open={purgeOpen} onOpenChange={setPurgeOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("Delete old messages")}</DialogTitle>
            <DialogDescription>
              {t("This cannot be undone.")} {t("Pinned and saved messages are always protected")}
            </DialogDescription>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            {t("This will permanently delete your messages older than {days} days.", {
              days: retention,
            })}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPurgeOpen(false)}>
              {t("Cancel")}
            </Button>
            <Button variant="destructive" disabled={purge.isPending} onClick={() => purge.mutate()}>
              {t("Delete")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
