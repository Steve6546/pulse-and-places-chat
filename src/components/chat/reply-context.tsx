import { createContext, useContext } from "react";
import type { Message } from "@/lib/chat-api";

export const ReplyContext = createContext<(message: Message | null) => void>(() => {});
export const useReply = () => useContext(ReplyContext);
