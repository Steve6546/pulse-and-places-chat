import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageSquare, Search, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/app/messages/")({
  component: MessagesIndex,
});

function MessagesIndex() {
  const t = useT();
  return (
    <div className="grid h-full place-items-center p-6">
      <div className="max-w-sm text-center">
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl border border-border bg-panel">
          <MessageSquare className="size-7 text-muted-foreground" />
        </div>
        <h1 className="text-lg font-semibold">{t("Your messages")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Select a conversation or start a new one with a friend.")}
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <Button asChild>
            <Link to="/app/friends">
              <UserPlus className="size-4" /> {t("Friends")}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/app/search">
              <Search className="size-4" /> {t("Search")}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
