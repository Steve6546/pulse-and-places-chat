import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export function UserAvatar({ name, url, className }: { name: string; url: string | null | undefined; className?: string }) {
  return (
    <Avatar className={cn("size-10", className)}>
      {url ? <AvatarImage src={url} alt="" /> : null}
      <AvatarFallback className="bg-gradient-brand text-xs font-semibold text-primary-foreground">{initials(name)}</AvatarFallback>
    </Avatar>
  );
}
