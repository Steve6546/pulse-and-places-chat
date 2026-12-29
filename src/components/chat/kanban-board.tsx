import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
import { Textarea } from "@/components/ui/textarea";
import { kanbanQuery } from "@/hooks/use-chat";
import { createKanbanTask, deleteKanbanTask, updateKanbanTask } from "@/lib/chat-api";
import type { KanbanStatus, KanbanTask, ServerMember } from "@/lib/nexus-types";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const COLUMNS: KanbanStatus[] = ["backlog", "todo", "doing", "review", "done"];

const columnLabel: Record<KanbanStatus, string> = {
  backlog: "Backlog",
  todo: "To do",
  doing: "In progress",
  review: "Review",
  done: "Done",
};

type TaskDraft = {
  title: string;
  description: string;
  status: KanbanStatus;
  priority: string;
  assigneeId: string;
  dueDate: string;
};

const emptyDraft = (status: KanbanStatus = "todo"): TaskDraft => ({
  title: "",
  description: "",
  status,
  priority: "normal",
  assigneeId: "none",
  dueDate: "",
});

function TaskDialog({
  open,
  onOpenChange,
  channelId,
  members,
  task,
  defaultStatus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channelId: string;
  members: ServerMember[];
  task: KanbanTask | null;
  defaultStatus: KanbanStatus;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<TaskDraft>(emptyDraft(defaultStatus));

  useEffect(() => {
    if (!open) return;
    setDraft(
      task
        ? {
            title: task.title,
            description: task.description,
            status: task.status as KanbanStatus,
            priority: task.priority,
            assigneeId: task.assignee_id ?? "none",
            dueDate: task.due_date ?? "",
          }
        : emptyDraft(defaultStatus),
    );
  }, [open, task, defaultStatus]);

  const save = useMutation({
    mutationFn: async () => {
      if (task) {
        await updateKanbanTask(task.id, {
          title: draft.title.trim(),
          description: draft.description,
          status: draft.status,
          priority: draft.priority,
          assignee_id: draft.assigneeId === "none" ? null : draft.assigneeId,
          due_date: draft.dueDate || null,
        });
      } else {
        await createKanbanTask({
          channelId,
          title: draft.title.trim(),
          description: draft.description,
          status: draft.status,
          priority: draft.priority,
          assigneeId: draft.assigneeId === "none" ? null : draft.assigneeId,
          dueDate: draft.dueDate || null,
        });
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["kanban", channelId] });
      onOpenChange(false);
      toast.success(t("Save changes"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.title.trim()) save.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{task ? t("Edit") : t("New task")}</DialogTitle>
          <DialogDescription>{t("Kanban board")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="task-title">{t("Task title")}</Label>
            <Input
              id="task-title"
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              maxLength={240}
              required
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="task-description">{t("Description")}</Label>
            <Textarea
              id="task-description"
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              rows={4}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t("Status")}</Label>
              <Select
                value={draft.status}
                onValueChange={(value) => setDraft({ ...draft, status: value as KanbanStatus })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COLUMNS.map((column) => (
                    <SelectItem key={column} value={column}>
                      {t(columnLabel[column])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>{t("Priority")}</Label>
              <Select
                value={draft.priority}
                onValueChange={(value) => setDraft({ ...draft, priority: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">{t("Low")}</SelectItem>
                  <SelectItem value="normal">{t("Normal")}</SelectItem>
                  <SelectItem value="high">{t("High")}</SelectItem>
                  <SelectItem value="urgent">{t("Urgent")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t("Assignee")}</Label>
              <Select
                value={draft.assigneeId}
                onValueChange={(value) => setDraft({ ...draft, assigneeId: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">—</SelectItem>
                  {members.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.display_name || member.username}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="task-due">{t("Due date")}</Label>
              <Input
                id="task-due"
                type="date"
                value={draft.dueDate}
                onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("Cancel")}
            </Button>
            <Button disabled={save.isPending}>{save.isPending ? t("Saving…") : t("Save")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function priorityClass(priority: string): string {
  if (priority === "urgent") return "bg-foreground text-background";
  if (priority === "high") return "border border-foreground/50 text-foreground";
  if (priority === "low") return "border border-border text-muted-foreground";
  return "bg-elevated text-muted-foreground";
}

export function KanbanBoard({
  channelId,
  members,
  canManage,
}: {
  channelId: string;
  members: ServerMember[];
  canManage: boolean;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const { data: tasks = [], isPending } = useQuery(kanbanQuery(channelId));
  const [dragId, setDragId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<KanbanStatus | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<KanbanTask | null>(null);
  const [defaultStatus, setDefaultStatus] = useState<KanbanStatus>("todo");

  const grouped = useMemo(() => {
    const map = new Map<KanbanStatus, KanbanTask[]>();
    for (const column of COLUMNS) map.set(column, []);
    for (const task of tasks) {
      const status = (
        COLUMNS.includes(task.status as KanbanStatus) ? task.status : "todo"
      ) as KanbanStatus;
      map.get(status)?.push(task);
    }
    return map;
  }, [tasks]);

  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: KanbanStatus }) =>
      updateKanbanTask(id, { status, position: Date.now() }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["kanban", channelId] }),
    onError: () => toast.error(t("Something went wrong")),
  });

  const remove = useMutation({
    mutationFn: deleteKanbanTask,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["kanban", channelId] }),
    onError: () => toast.error(t("Something went wrong")),
  });

  function openNew(status: KanbanStatus) {
    setEditing(null);
    setDefaultStatus(status);
    setDialogOpen(true);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">{t("Kanban")}</h2>
          <p className="text-[11px] text-muted-foreground">
            {tasks.length} {t("Tasks")}
          </p>
        </div>
        {canManage && (
          <Button size="sm" onClick={() => openNew("todo")}>
            <Plus className="size-3.5" /> {t("New task")}
          </Button>
        )}
      </div>
      <div className="nexus-scroll min-h-0 flex-1 overflow-x-auto overflow-y-hidden p-3">
        <div className="flex h-full min-w-max gap-3">
          {COLUMNS.map((column) => {
            const list = grouped.get(column) ?? [];
            return (
              <div
                key={column}
                className={cn(
                  "flex h-full w-64 shrink-0 flex-col rounded-xl border border-border bg-panel/60",
                  overColumn === column && "border-foreground/40 bg-accent/30",
                )}
                onDragOver={(event) => {
                  event.preventDefault();
                  setOverColumn(column);
                }}
                onDragLeave={() => setOverColumn(null)}
                onDrop={() => {
                  if (dragId) move.mutate({ id: dragId, status: column });
                  setDragId(null);
                  setOverColumn(null);
                }}
              >
                <div className="flex items-center justify-between px-2.5 py-2">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {t(columnLabel[column])}
                    <span className="rounded-full bg-elevated px-1.5 text-[9px]">
                      {list.length}
                    </span>
                  </span>
                  {canManage && (
                    <button
                      className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                      onClick={() => openNew(column)}
                      aria-label={t("Add task")}
                    >
                      <Plus className="size-3.5" />
                    </button>
                  )}
                </div>
                <div className="nexus-scroll min-h-0 flex-1 space-y-2 overflow-y-auto px-2 pb-2">
                  {isPending && <p className="px-1 text-[11px] text-muted-foreground">…</p>}
                  {list.map((task) => (
                    <article
                      key={task.id}
                      draggable
                      onDragStart={() => setDragId(task.id)}
                      onDragEnd={() => setDragId(null)}
                      className="cursor-grab rounded-lg border border-border bg-card p-2.5 active:cursor-grabbing"
                    >
                      <div className="flex items-start gap-1.5">
                        <p className="min-w-0 flex-1 text-xs font-medium leading-5">{task.title}</p>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                              aria-label={t("Menu")}
                            >
                              <MoreHorizontal className="size-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onSelect={() => {
                                setEditing(task);
                                setDialogOpen(true);
                              }}
                            >
                              {t("Edit")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onSelect={() => remove.mutate(task.id)}
                            >
                              <Trash2 className="size-4" /> {t("Delete")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      {task.description && (
                        <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-muted-foreground">
                          {task.description}
                        </p>
                      )}
                      <div className="mt-2 flex items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[9px] font-medium",
                            priorityClass(task.priority),
                          )}
                        >
                          {t(
                            task.priority === "urgent"
                              ? "Urgent"
                              : task.priority === "high"
                                ? "High"
                                : task.priority === "low"
                                  ? "Low"
                                  : "Normal",
                          )}
                        </span>
                        {task.due_date && (
                          <span className="inline-flex items-center gap-0.5 text-[9px] text-muted-foreground">
                            <CalendarDays className="size-2.5" />
                            {new Date(task.due_date).toLocaleDateString()}
                          </span>
                        )}
                        <span className="ms-auto">
                          {task.assignee ? (
                            <Avatar
                              name={task.assignee.display_name || task.assignee.username}
                              url={task.assignee.avatar_url}
                              size={20}
                            />
                          ) : null}
                        </span>
                      </div>
                    </article>
                  ))}
                  {!isPending && list.length === 0 && (
                    <p className="px-1 py-6 text-center text-[10px] text-muted-foreground">
                      {t("No tasks")}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <TaskDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        channelId={channelId}
        members={members}
        task={editing}
        defaultStatus={defaultStatus}
      />
    </div>
  );
}
