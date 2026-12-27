import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  notFound,
  Outlet,
  useNavigate,
  useParams,
} from "@tanstack/react-router";
import { ChevronDown, Copy, Hash, LogOut, Plus, Settings, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { channelsQuery, profileQuery, serverQuery } from "@/hooks/use-chat";
import { ServerSettingsDialog } from "@/components/chat/server-settings-dialog";
import { createChannel, deleteServer, leaveServer } from "@/lib/chat-api";
import { normalizeChannelName } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/$serverId")({
  loader: async ({ context, params }) => {
    const server = await context.queryClient.ensureQueryData(serverQuery(params.serverId));
    if (!server) throw notFound();
    await context.queryClient.ensureQueryData(channelsQuery(params.serverId));
  },
  notFoundComponent: () => (
    <div className="grid flex-1 place-items-center text-muted-foreground">
      هذا السيرفر غير موجود أو لست عضواً فيه.
    </div>
  ),
  errorComponent: () => (
    <div className="grid flex-1 place-items-center text-muted-foreground">تعذّر تحميل السيرفر.</div>
  ),
  component: ServerLayout,
});

function ServerLayout() {
  const { serverId } = Route.useParams();
  const { data: server } = useSuspenseQuery(serverQuery(serverId));
  const { data: channels } = useSuspenseQuery(channelsQuery(serverId));
  const { data: me } = useSuspenseQuery(profileQuery());
  const { channelId } = useParams({ strict: false });
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [addOpen, setAddOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isOwner = server?.owner_id === me.id;

  const add = useMutation({
    mutationFn: (name: string) => createChannel(serverId, name, channels.length),
    onSuccess: async (c) => {
      await queryClient.invalidateQueries({ queryKey: ["channels", serverId] });
      setAddOpen(false);
      void navigate({ to: "/app/$serverId/$channelId", params: { serverId, channelId: c.id } });
    },
    onError: () => toast.error("تعذّر إنشاء القناة"),
  });
  const leave = useMutation({
    mutationFn: () => (isOwner ? deleteServer(serverId) : leaveServer(serverId)),
    onSuccess: async () => {
      setConfirmLeave(false);
      await queryClient.invalidateQueries({ queryKey: ["servers"] });
      void navigate({ to: "/app" });
    },
    onError: () => toast.error("تعذّر تنفيذ العملية"),
  });

  if (!server) return null;

  function onAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = normalizeChannelName(String(new FormData(e.currentTarget).get("name") ?? ""));
    if (name) add.mutate(name);
  }

  return (
    <>
      <aside className="flex w-36 shrink-0 flex-col border-e bg-panel sm:w-56">
        <DropdownMenu dir="rtl">
          <DropdownMenuTrigger className="flex h-16 items-center justify-between border-b px-4 font-semibold transition-colors hover:bg-accent/50">
            <span className="truncate">{server.name}</span>
            <ChevronDown className="size-4 shrink-0" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuItem
              onSelect={() => {
                void navigator.clipboard.writeText(server.invite_code);
                toast.success("تم نسخ رمز الدعوة");
              }}
            >
              <Copy /> نسخ رمز الدعوة{" "}
              <span className="ms-auto font-mono text-xs text-muted-foreground" dir="ltr">
                {server.invite_code}
              </span>
            </DropdownMenuItem>
            {isOwner && (
              <DropdownMenuItem onSelect={() => setAddOpen(true)}>
                <Plus /> قناة جديدة
              </DropdownMenuItem>
            )}
            {isOwner && (
              <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
                <Settings /> إعدادات السيرفر
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => setConfirmLeave(true)}
            >
              {isOwner ? (
                <>
                  <Trash2 /> حذف السيرفر
                </>
              ) : (
                <>
                  <LogOut /> مغادرة السيرفر
                </>
              )}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="scrollbar-thin flex-1 overflow-y-auto p-2">
          <div className="flex items-center justify-between px-2 pb-1 pt-3 text-xs font-semibold text-muted-foreground">
            <span>القنوات النصية</span>
            {isOwner && (
              <button
                aria-label="قناة جديدة"
                onClick={() => setAddOpen(true)}
                className="rounded p-0.5 hover:bg-accent hover:text-foreground"
              >
                <Plus className="size-4" />
              </button>
            )}
          </div>
          {channels.map((c, i) => (
            <Link
              key={c.id}
              to="/app/$serverId/$channelId"
              params={{ serverId, channelId: c.id }}
              className={cn(
                "flex items-center gap-2 rounded-lg px-2 py-1.5 text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground",
                channelId === c.id && "bg-accent text-foreground",
              )}
            >
              <span
                className="channel-dot"
                style={{ backgroundColor: `var(--chart-${(i % 5) + 1})` }}
              />
              <Hash className="size-4 shrink-0" />
              <span className="truncate">{c.name}</span>
            </Link>
          ))}
        </div>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">
        <Outlet />
      </section>
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>قناة نصية جديدة</DialogTitle>
          </DialogHeader>
          <form onSubmit={onAdd} className="grid gap-3">
            <Input
              name="name"
              placeholder="مثلاً: الإعلانات"
              maxLength={50}
              required
              aria-label="اسم القناة"
            />
            <Button disabled={add.isPending} className="bg-gradient-brand">
              إنشاء القناة
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      {isOwner && (
        <ServerSettingsDialog server={server} open={settingsOpen} onOpenChange={setSettingsOpen} />
      )}
      <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isOwner ? "حذف السيرفر نهائياً؟" : "مغادرة السيرفر؟"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isOwner
                ? "سيُحذف السيرفر وجميع قنواته ورسائله. لا يمكن استرجاع البيانات."
                : "لن تتمكن من رؤية قنوات هذا السيرفر حتى تنضم مجدداً."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              onClick={() => leave.mutate()}
              disabled={leave.isPending}
            >
              {isOwner ? "حذف نهائي" : "مغادرة"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
