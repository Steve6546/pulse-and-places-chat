import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Camera, Plus } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { createServer, joinServer, updateServer, uploadServerImage } from "@/lib/chat-api";
import { validateAvatar } from "@/lib/message-rules";
import { useT } from "@/lib/i18n";

export function CreateServerDialog() {
  const [open, setOpen] = useState(false);
  const [icon, setIcon] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const t = useT();

  useEffect(() => {
    if (!icon) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(icon);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [icon]);

  const create = useMutation({
    mutationFn: async (values: { name: string; description: string }) => {
      const server = await createServer(values.name, values.description);
      if (icon) {
        const iconUrl = await uploadServerImage(server.id, icon, "icon");
        await updateServer(server.id, { icon_url: iconUrl });
      }
      return server;
    },
    onSuccess: async (server) => {
      await queryClient.invalidateQueries({ queryKey: ["servers"] });
      setOpen(false);
      setIcon(null);
      void navigate({ to: "/app/servers/$serverId", params: { serverId: server.id } });
      toast.success(t("Server created"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const join = useMutation({
    mutationFn: joinServer,
    onSuccess: async (serverId) => {
      await queryClient.invalidateQueries({ queryKey: ["servers"] });
      setOpen(false);
      void navigate({ to: "/app/servers/$serverId", params: { serverId } });
    },
    onError: () => toast.error(t("Invite code")),
  });

  function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    if (!name) return;
    create.mutate({ name, description: String(form.get("description") ?? "").trim() });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DialogTrigger asChild>
            <button
              aria-label={t("Create server")}
              className="mx-auto grid size-12 place-items-center rounded-2xl border border-border bg-panel text-muted-foreground transition-colors hover:rounded-xl hover:border-foreground/30 hover:text-foreground"
            >
              <Plus className="size-5" />
            </button>
          </DialogTrigger>
        </TooltipTrigger>
        <TooltipContent side="right">{t("Create server")}</TooltipContent>
      </Tooltip>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("Create server")}</DialogTitle>
          <DialogDescription>{t("The calm workspace for builders")}</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="create">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="create">{t("Create")}</TabsTrigger>
            <TabsTrigger value="join">{t("Join")}</TabsTrigger>
          </TabsList>
          <TabsContent value="create">
            <form onSubmit={onCreate} className="mt-4 grid gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-dashed border-border bg-panel text-muted-foreground hover:text-foreground"
                  aria-label={t("Upload")}
                >
                  {preview ? (
                    <img src={preview} alt="" className="size-full object-cover" />
                  ) : (
                    <Camera className="size-5" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <Label htmlFor="server-name">{t("Server name")}</Label>
                  <Input
                    id="server-name"
                    name="name"
                    required
                    maxLength={60}
                    placeholder="NEXUS Studio"
                    className="mt-1"
                  />
                </div>
                <input
                  ref={input}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const error = validateAvatar(file);
                    if (error) {
                      toast.error(error);
                      event.target.value = "";
                      return;
                    }
                    setIcon(file);
                  }}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="server-description">{t("Server description")}</Label>
                <Input
                  id="server-description"
                  name="description"
                  maxLength={140}
                  placeholder={t("Description")}
                />
              </div>
              <Button disabled={create.isPending} className="w-full">
                {create.isPending ? t("Saving…") : t("Create")}
              </Button>
            </form>
          </TabsContent>
          <TabsContent value="join">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const code = String(new FormData(event.currentTarget).get("code") ?? "");
                if (code.trim()) join.mutate(code);
              }}
              className="mt-4 grid gap-3"
            >
              <Label htmlFor="invite-code">{t("Invite code")}</Label>
              <Input id="invite-code" name="code" dir="ltr" required className="font-mono" />
              <Button disabled={join.isPending} className="w-full">
                {join.isPending ? t("Saving…") : t("Join")}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
