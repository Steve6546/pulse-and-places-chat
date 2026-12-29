import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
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
import { rolesQuery } from "@/hooks/use-chat";
import {
  createChannel,
  deleteChannel,
  listChannelAccess,
  setChannelAccess,
  updateChannel,
} from "@/lib/chat-api";
import type { ChannelRow } from "@/lib/nexus-types";
import { normalizeChannelName } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function ChannelDialog({
  serverId,
  open,
  onOpenChange,
  position,
  channel,
  defaultKind = "text",
  defaultPrivate = false,
  onDeleted,
}: {
  serverId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  position: number;
  channel?: ChannelRow | null;
  defaultKind?: "text" | "kanban";
  defaultPrivate?: boolean;
  onDeleted?: () => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const { data: roles = [] } = useQuery(rolesQuery(serverId));
  const [name, setName] = useState(channel?.name ?? "");
  const [topic, setTopic] = useState(channel?.topic ?? "");
  const [kind, setKind] = useState<"text" | "kanban">(
    channel?.kind === "kanban" ? "kanban" : defaultKind,
  );
  const [isPrivate, setIsPrivate] = useState(channel?.is_private ?? defaultPrivate);
  const [access, setAccess] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setName(channel?.name ?? "");
    setTopic(channel?.topic ?? "");
    setKind(channel?.kind === "kanban" ? "kanban" : channel ? "text" : defaultKind);
    setIsPrivate(channel?.is_private ?? defaultPrivate);
    if (channel) {
      void listChannelAccess(channel.id).then(setAccess);
    } else {
      setAccess([]);
    }
  }, [open, channel, defaultKind, defaultPrivate]);

  const save = useMutation({
    mutationFn: async () => {
      const cleanName = normalizeChannelName(name) || "channel";
      if (channel) {
        await updateChannel(channel.id, {
          name: cleanName,
          topic,
          kind,
          is_private: isPrivate,
        });
        await setChannelAccess(channel.id, isPrivate ? access : []);
      } else {
        const created = await createChannel(
          serverId,
          { name: cleanName, topic, kind, isPrivate },
          position,
        );
        if (isPrivate) await setChannelAccess(created.id, access);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["channels", serverId] });
      await queryClient.invalidateQueries({ queryKey: ["channel-unread", serverId] });
      onOpenChange(false);
      toast.success(channel ? t("Channel updated") : t("Channel created"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const remove = useMutation({
    mutationFn: () => deleteChannel(channel?.id ?? ""),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["channels", serverId] });
      onOpenChange(false);
      onDeleted?.();
      toast.success(t("Channel deleted"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    save.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{channel ? t("Edit channel") : t("Create channel")}</DialogTitle>
          <DialogDescription>{t("Channels")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="channel-name">{t("Channel name")}</Label>
            <Input
              id="channel-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={50}
              required
              dir="ltr"
              placeholder="design-notes"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="channel-topic">{t("Description")}</Label>
            <Input
              id="channel-topic"
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              maxLength={200}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t("Type")}</Label>
            <Select value={kind} onValueChange={(value) => setKind(value as "text" | "kanban")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="text">{t("Text channel")}</SelectItem>
                <SelectItem value="kanban">{t("Kanban board")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <p className="text-sm font-medium">{t("Private channel")}</p>
              <p className="text-[11px] text-muted-foreground">{t("Roles")}</p>
            </div>
            <Switch checked={isPrivate} onCheckedChange={setIsPrivate} />
          </div>
          {isPrivate && (
            <div className="grid gap-1.5 rounded-lg border border-border p-3">
              <p className="text-xs font-medium">{t("Roles")}</p>
              <div className="flex flex-wrap gap-1.5">
                {roles.map((role) => {
                  const active = access.includes(role.id);
                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() =>
                        setAccess((current) =>
                          active ? current.filter((id) => id !== role.id) : [...current, role.id],
                        )
                      }
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[11px]",
                        active
                          ? "border-foreground/40 bg-foreground/10 text-foreground"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      {role.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
            {channel ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => remove.mutate()}
                disabled={remove.isPending}
              >
                {t("Delete channel")}
              </Button>
            ) : (
              <span />
            )}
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
