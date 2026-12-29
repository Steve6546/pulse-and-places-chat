import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  Check,
  Copy,
  Crown,
  Hash,
  LayoutGrid,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/nexus/avatar";
import { useOnlineUsers } from "@/components/nexus/presence";
import { ChannelDialog } from "@/components/chat/channel-dialog";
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
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { channelsQuery, memberRolesQuery, membersQuery, rolesQuery } from "@/hooks/use-chat";
import {
  assignRole,
  cancelInvite,
  createRole,
  deleteRole,
  inviteToServer,
  kickMember,
  listPendingInvites,
  removeRole,
  updateRole,
  updateServer,
  uploadServerImage,
} from "@/lib/chat-api";
import type { ChannelRow, PermissionKey, RoleRow, ServerRow } from "@/lib/nexus-types";
import { validateAvatar } from "@/lib/message-rules";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const PERMISSIONS: PermissionKey[] = [
  "manage_server",
  "manage_channels",
  "manage_roles",
  "manage_members",
  "manage_messages",
  "send_messages",
  "view_channels",
  "create_invites",
];

function permissionLabel(key: PermissionKey, t: (key: string) => string): string {
  const labels: Record<PermissionKey, string> = {
    manage_server: t("Manage server"),
    manage_channels: t("Manage channels"),
    manage_roles: t("Manage roles"),
    manage_members: t("Manage members"),
    manage_messages: t("Manage messages"),
    send_messages: t("Send messages"),
    view_channels: t("View channels"),
    create_invites: t("Create invites"),
  };
  return labels[key];
}

function RoleEditor({
  role,
  serverId,
  onDone,
}: {
  role: RoleRow;
  serverId: string;
  onDone: () => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [name, setName] = useState(role.name);
  const [color, setColor] = useState(role.color);
  const [permissions, setPermissions] = useState<Record<string, boolean>>(
    (role.permissions ?? {}) as Record<string, boolean>,
  );
  const readonly = role.name === "Owner" || permissions["all"] === true;

  const save = useMutation({
    mutationFn: () => updateRole(role.id, { name, color, permissions }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["roles", serverId] });
      await queryClient.invalidateQueries({ queryKey: ["member-roles", serverId] });
      onDone();
      toast.success(t("Role created"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const remove = useMutation({
    mutationFn: () => deleteRole(role.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["roles", serverId] });
      onDone();
      toast.success(t("Role deleted"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(color) ? color : "#a1a1aa"}
          onChange={(event) => setColor(event.target.value)}
          className="size-7 cursor-pointer rounded-md border border-border bg-transparent"
          aria-label={t("Color")}
          disabled={readonly}
        />
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="h-8 flex-1 text-xs"
          disabled={readonly}
        />
        <span
          className="rounded-full border border-border px-2 py-0.5 text-[10px]"
          style={{ color }}
        >
          {name}
        </span>
        {!readonly && (
          <>
            <Button
              size="sm"
              className="h-8"
              onClick={() => save.mutate()}
              disabled={save.isPending}
            >
              <Check className="size-3.5" /> {t("Save")}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-8 text-destructive"
              onClick={() => remove.mutate()}
              aria-label={t("Delete")}
            >
              <Trash2 className="size-3.5" />
            </Button>
          </>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {PERMISSIONS.map((key) => (
          <label
            key={key}
            className={cn(
              "flex items-center justify-between gap-2 rounded-lg border border-border px-2 py-1.5 text-[10px]",
              readonly && "opacity-60",
            )}
          >
            <span className="truncate">{permissionLabel(key, t)}</span>
            <Switch
              checked={Boolean(permissions[key]) || readonly}
              disabled={readonly}
              onCheckedChange={(checked) =>
                setPermissions((current) => ({ ...current, [key]: checked }))
              }
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export type ServerSettingsTab = "overview" | "channels" | "members" | "roles" | "invites";

export function ServerSettingsDialog({
  server,
  open,
  onOpenChange,
  canManage,
  isOwner,
  initialTab = "overview",
}: {
  server: ServerRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canManage: boolean;
  isOwner: boolean;
  initialTab?: ServerSettingsTab;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const { data: members = [] } = useQuery({ ...membersQuery(server.id), enabled: open });
  const { data: roles = [] } = useQuery({ ...rolesQuery(server.id), enabled: open });
  const { data: memberRoles = [] } = useQuery({ ...memberRolesQuery(server.id), enabled: open });
  const { data: channels = [] } = useQuery({ ...channelsQuery(server.id), enabled: open });
  const { data: pendingInvites = [], refetch: refetchInvites } = useQuery({
    queryKey: ["pending-invites", server.id],
    queryFn: () => listPendingInvites(server.id),
    enabled: open,
  });

  const [name, setName] = useState(server.name);
  const [description, setDescription] = useState(server.description ?? "");
  const [icon, setIcon] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);
  const [iconPreview, setIconPreview] = useState<string | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [inviteName, setInviteName] = useState("");
  const [roleName, setRoleName] = useState("");
  const [roleColor, setRoleColor] = useState("#a1a1aa");
  const [memberSearch, setMemberSearch] = useState("");
  const [channelOpen, setChannelOpen] = useState(false);
  const [editChannel, setEditChannel] = useState<ChannelRow | null>(null);
  const iconInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);
  const online = useOnlineUsers();
  const onlineCount = members.filter((member) => online.includes(member.id)).length;
  const owner = members.find((member) => member.id === server.owner_id) ?? null;
  const visibleMembers = members.filter((member) => {
    const query = memberSearch.trim().toLowerCase();
    if (!query) return true;
    return (
      member.username.toLowerCase().includes(query) ||
      member.display_name.toLowerCase().includes(query)
    );
  });

  useEffect(() => {
    if (!open) return;
    setName(server.name);
    setDescription(server.description ?? "");
    setIcon(null);
    setBanner(null);
  }, [open, server]);

  useEffect(() => {
    if (!icon) {
      setIconPreview(null);
      return;
    }
    const url = URL.createObjectURL(icon);
    setIconPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [icon]);

  useEffect(() => {
    if (!banner) {
      setBannerPreview(null);
      return;
    }
    const url = URL.createObjectURL(banner);
    setBannerPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [banner]);

  const save = useMutation({
    mutationFn: async () => {
      let iconUrl = server.icon_url;
      let bannerUrl = server.banner_url;
      if (icon) iconUrl = await uploadServerImage(server.id, icon, "icon");
      if (banner) bannerUrl = await uploadServerImage(server.id, banner, "banner");
      await updateServer(server.id, {
        name: name.trim(),
        description,
        icon_url: iconUrl,
        banner_url: bannerUrl,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["servers"] });
      await queryClient.invalidateQueries({ queryKey: ["server", server.id] });
      toast.success(t("Save changes"));
      onOpenChange(false);
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const invite = useMutation({
    mutationFn: (username: string) => inviteToServer(server.id, username),
    onSuccess: async () => {
      setInviteName("");
      await refetchInvites();
      toast.success(t("Invite sent"));
    },
    onError: () => toast.error(t("Search by username")),
  });

  const createNewRole = useMutation({
    mutationFn: () =>
      createRole(server.id, roleName.trim(), roleColor, {
        send_messages: true,
        view_channels: true,
        create_invites: true,
      }),
    onSuccess: async () => {
      setRoleName("");
      await queryClient.invalidateQueries({ queryKey: ["roles", server.id] });
      toast.success(t("Role created"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const kick = useMutation({
    mutationFn: (userId: string) => kickMember(server.id, userId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["members", server.id] });
      toast.success(t("Member removed"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const addRole = useMutation({
    mutationFn: ({ userId, roleId }: { userId: string; roleId: string }) =>
      assignRole(server.id, userId, roleId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["member-roles", server.id] });
      await queryClient.invalidateQueries({ queryKey: ["members", server.id] });
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const dropRole = useMutation({
    mutationFn: ({ userId, roleId }: { userId: string; roleId: string }) =>
      removeRole(server.id, userId, roleId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["member-roles", server.id] });
      await queryClient.invalidateQueries({ queryKey: ["members", server.id] });
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const cancel = useMutation({
    mutationFn: cancelInvite,
    onSuccess: async () => {
      await refetchInvites();
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  function onOverview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    save.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[85dvh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("Server settings")}</DialogTitle>
          <DialogDescription>{server.name}</DialogDescription>
        </DialogHeader>
        <Tabs key={initialTab} defaultValue={initialTab} className="flex min-h-0 flex-1 flex-col">
          <TabsList className="grid h-auto w-full shrink-0 grid-cols-3 gap-1 sm:grid-cols-5">
            <TabsTrigger value="overview" className="text-[11px] sm:text-xs">
              {t("Overview")}
            </TabsTrigger>
            <TabsTrigger value="channels" className="text-[11px] sm:text-xs">
              {t("Channels")}
            </TabsTrigger>
            <TabsTrigger value="members" className="text-[11px] sm:text-xs">
              {t("Members")}
            </TabsTrigger>
            <TabsTrigger value="roles" className="text-[11px] sm:text-xs">
              {t("Roles")}
            </TabsTrigger>
            <TabsTrigger value="invites" className="text-[11px] sm:text-xs">
              {t("Invites")}
            </TabsTrigger>
          </TabsList>
          <div className="nexus-scroll mt-3 min-h-0 flex-1 overflow-y-auto pe-1">
            <TabsContent value="overview" className="space-y-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl border border-border bg-card p-3">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {t("Members")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">{members.length}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {onlineCount} {t("Online")}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card p-3">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {t("Channels")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">{channels.length}</p>
                  <p className="text-[10px] text-muted-foreground">{t("All channels")}</p>
                </div>
                <div className="rounded-xl border border-border bg-card p-3">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {t("Roles")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">{roles.length}</p>
                  <p className="text-[10px] text-muted-foreground">{t("Permissions")}</p>
                </div>
                <div className="rounded-xl border border-border bg-card p-3">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {t("Invites")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">{pendingInvites.length}</p>
                  <p className="text-[10px] text-muted-foreground">{t("Pending")}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-3">
                <Crown className="size-4 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {t("Owner")}
                  </p>
                  <p className="truncate text-sm font-medium">
                    {owner?.display_name || owner?.username || "—"}
                  </p>
                </div>
                {isOwner && (
                  <span className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">
                    {t("Owner tools")}
                  </span>
                )}
              </div>
              <form onSubmit={onOverview} className="grid gap-4">
                <div className="relative overflow-hidden rounded-xl border border-border bg-panel">
                  <button
                    type="button"
                    onClick={() => bannerInput.current?.click()}
                    className="grid h-28 w-full place-items-center bg-elevated/40 text-muted-foreground hover:text-foreground"
                  >
                    {bannerPreview || server.banner_url ? (
                      <img
                        src={bannerPreview ?? server.banner_url ?? ""}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <span className="flex items-center gap-1.5 text-xs">
                        <Camera className="size-4" /> {t("Change cover")}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => iconInput.current?.click()}
                    className="absolute -bottom-1 start-3 grid size-16 place-items-center overflow-hidden rounded-2xl border-4 border-card bg-panel"
                  >
                    {iconPreview || server.icon_url ? (
                      <img
                        src={iconPreview ?? server.icon_url ?? ""}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <Camera className="size-5 text-muted-foreground" />
                    )}
                  </button>
                  <input
                    ref={iconInput}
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
                      setIcon(file);
                    }}
                  />
                  <input
                    ref={bannerInput}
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
                      setBanner(file);
                    }}
                  />
                </div>
                <div className="mt-6 grid gap-1.5">
                  <Label htmlFor="settings-name">{t("Server name")}</Label>
                  <Input
                    id="settings-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={60}
                    disabled={!canManage}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="settings-description">{t("Server description")}</Label>
                  <Textarea
                    id="settings-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={280}
                    rows={3}
                    disabled={!canManage}
                  />
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-border bg-panel p-3">
                  <span className="min-w-0 flex-1 truncate font-mono text-xs" dir="ltr">
                    {server.invite_code}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void navigator.clipboard.writeText(server.invite_code);
                      toast.success(t("Copied"));
                    }}
                  >
                    <Copy className="size-3.5" /> {t("Copy")}
                  </Button>
                </div>
                {canManage && (
                  <div className="flex justify-end">
                    <Button disabled={save.isPending}>
                      {save.isPending ? t("Saving…") : t("Save changes")}
                    </Button>
                  </div>
                )}
              </form>
            </TabsContent>

            <TabsContent value="channels" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {channels.length} {t("Channels")}
                </p>
                {canManage && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditChannel(null);
                      setChannelOpen(true);
                    }}
                  >
                    <Plus className="size-4" /> {t("New channel")}
                  </Button>
                )}
              </div>
              {channels.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {t("No channels yet")}
                </p>
              )}
              {channels.map((channel) => (
                <div
                  key={channel.id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-card p-2.5"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-elevated text-muted-foreground">
                    {channel.kind === "kanban" ? (
                      <LayoutGrid className="size-4" />
                    ) : (
                      <Hash className="size-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{channel.name}</p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {channel.topic ||
                        (channel.is_private ? t("Private channel") : t("Text channel"))}
                    </p>
                  </div>
                  {channel.is_private && <Shield className="size-3.5 text-muted-foreground" />}
                  {canManage && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      onClick={() => {
                        setEditChannel(channel);
                        setChannelOpen(true);
                      }}
                      aria-label={t("Edit channel")}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                  )}
                </div>
              ))}
              <ChannelDialog
                serverId={server.id}
                open={channelOpen}
                onOpenChange={(next) => {
                  setChannelOpen(next);
                  if (!next) setEditChannel(null);
                }}
                position={channels.length}
                channel={editChannel}
                onDeleted={() => {
                  void queryClient.invalidateQueries({ queryKey: ["channels", server.id] });
                }}
              />
            </TabsContent>

            <TabsContent value="members" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {members.length} {t("Members")} · {onlineCount} {t("Online")}
                </p>
                {owner && (
                  <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Crown className="size-3" /> {owner.display_name || owner.username}
                  </span>
                )}
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute inset-y-0 start-2.5 my-auto size-3.5 text-muted-foreground" />
                <Input
                  value={memberSearch}
                  onChange={(event) => setMemberSearch(event.target.value)}
                  placeholder={t("Search members")}
                  className="h-9 ps-8 text-xs"
                />
              </div>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (inviteName.trim()) invite.mutate(inviteName);
                }}
                className="flex gap-2"
              >
                <Input
                  value={inviteName}
                  onChange={(event) => setInviteName(event.target.value)}
                  placeholder={t("Invite by username")}
                  dir="ltr"
                />
                <Button disabled={invite.isPending}>
                  <UserPlus className="size-4" /> {t("Invite")}
                </Button>
              </form>
              {visibleMembers.length === 0 && (
                <p className="py-6 text-center text-xs text-muted-foreground">{t("No results")}</p>
              )}
              {visibleMembers.map((member) => {
                const rolesForMember = memberRoles.filter((row) => row.user_id === member.id);
                return (
                  <div
                    key={member.id}
                    className="flex items-center gap-3 rounded-xl border border-border bg-card p-2.5"
                  >
                    <Avatar
                      name={member.display_name || member.username}
                      url={member.avatar_url}
                      size={36}
                      showPresence
                      online={online.includes(member.id)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {member.display_name || member.username}
                        {member.id === server.owner_id && (
                          <span className="ms-1.5 rounded bg-elevated px-1 text-[9px] text-muted-foreground">
                            {t("Owner")}
                          </span>
                        )}
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground" dir="ltr">
                        @{member.username}
                      </p>
                      <div className="mt-0.5 flex flex-wrap gap-1">
                        {rolesForMember.map((row) => (
                          <span
                            key={row.role_id}
                            className="rounded-full border border-border px-1.5 py-0.5 text-[9px]"
                            style={{ color: row.role.color }}
                          >
                            {row.role.name}
                          </span>
                        ))}
                      </div>
                    </div>
                    {canManage && member.id !== server.owner_id && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                            aria-label={t("Roles")}
                          >
                            <MoreHorizontal className="size-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <DropdownMenuLabel>{t("Roles")}</DropdownMenuLabel>
                          {roles
                            .filter((role) => role.name !== "Owner")
                            .map((role) => {
                              const active = rolesForMember.some((row) => row.role_id === role.id);
                              return (
                                <DropdownMenuItem
                                  key={role.id}
                                  onSelect={() => {
                                    if (active)
                                      dropRole.mutate({ userId: member.id, roleId: role.id });
                                    else addRole.mutate({ userId: member.id, roleId: role.id });
                                  }}
                                >
                                  <span
                                    className="size-2 rounded-full"
                                    style={{ backgroundColor: role.color }}
                                  />
                                  {role.name}
                                  {active && <Check className="ms-auto size-3.5" />}
                                </DropdownMenuItem>
                              );
                            })}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onSelect={() => kick.mutate(member.id)}
                          >
                            <Trash2 className="size-4" /> {t("Kick")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                );
              })}
            </TabsContent>

            <TabsContent value="roles" className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {t("Permissions")}
                </span>
                {canManage &&
                  [
                    { name: "Admin", color: "#d4d4d8" },
                    { name: "Moderator", color: "#a1a1aa" },
                    { name: "Member", color: "#71717a" },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                      onClick={() => {
                        setRoleName(preset.name);
                        setRoleColor(preset.color);
                      }}
                    >
                      {preset.name}
                    </button>
                  ))}
              </div>
              {canManage && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (roleName.trim()) createNewRole.mutate();
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="color"
                    value={roleColor}
                    onChange={(event) => setRoleColor(event.target.value)}
                    className="size-9 cursor-pointer rounded-lg border border-border bg-transparent"
                    aria-label={t("Color")}
                  />
                  <Input
                    value={roleName}
                    onChange={(event) => setRoleName(event.target.value)}
                    placeholder={t("Role name")}
                    maxLength={32}
                  />
                  <Button disabled={createNewRole.isPending}>
                    <Plus className="size-4" /> {t("Create role")}
                  </Button>
                </form>
              )}
              {roles.map((role) => (
                <RoleEditor
                  key={role.id}
                  role={role}
                  serverId={server.id}
                  onDone={() => undefined}
                />
              ))}
            </TabsContent>

            <TabsContent value="invites" className="space-y-2">
              {pendingInvites.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {t("No notifications")}
                </p>
              )}
              {pendingInvites.map((inviteRow) => (
                <div
                  key={inviteRow.id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-card p-2.5"
                >
                  <Avatar
                    name={inviteRow.invitee.display_name || inviteRow.invitee.username}
                    url={inviteRow.invitee.avatar_url}
                    size={32}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{inviteRow.invitee.display_name}</p>
                    <p className="text-[10px] text-muted-foreground" dir="ltr">
                      @{inviteRow.invitee.username}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => cancel.mutate(inviteRow.id)}
                    aria-label={t("Cancel")}
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>
              ))}
            </TabsContent>
          </div>
        </Tabs>
        {!canManage && (
          <p className="flex items-center gap-1.5 border-t border-border pt-3 text-[11px] text-muted-foreground">
            <Shield className="size-3.5" /> {t("Permissions")}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
