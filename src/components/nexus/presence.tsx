import { createContext, useContext, type ReactNode } from "react";
import { usePresence } from "@/hooks/use-chat";

const PresenceContext = createContext<string[]>([]);

export function PresenceProvider({
  me,
  children,
}: {
  me: { id: string; name: string } | null;
  children: ReactNode;
}) {
  const online = usePresence(me);
  return <PresenceContext.Provider value={online}>{children}</PresenceContext.Provider>;
}

export function useOnlineUsers(): string[] {
  return useContext(PresenceContext);
}

export function useIsOnline(userId: string, lastSeenAt?: string | null): boolean {
  const online = useOnlineUsers();
  if (online.includes(userId)) return true;
  if (!lastSeenAt) return false;
  return Date.now() - new Date(lastSeenAt).getTime() < 3 * 60 * 1000;
}
