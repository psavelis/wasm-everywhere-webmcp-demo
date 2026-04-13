import { Bot, User, Wrench, Clock, CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "./ui/badge";
import { formatDuration } from "@/lib/utils";
import type { ChatMessage as ChatMessageType } from "@/lib/types";

interface ChatMessageProps {
  message: ChatMessageType;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}
    >
      {/* Avatar */}
      <div
        className={`
          flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center
          ${isUser ? "bg-primary" : "bg-violet-500/20"}
        `}
      >
        {isUser ? (
          <User className="w-4 h-4 text-primary-foreground" />
        ) : (
          <Bot className="w-4 h-4 text-violet-400" />
        )}
      </div>

      {/* Message content */}
      <div
        className={`
          flex-1 space-y-2 max-w-[80%]
          ${isUser ? "items-end" : "items-start"}
        `}
      >
        <div
          className={`
            rounded-lg px-4 py-2 text-sm
            ${
              isUser
                ? "bg-primary text-primary-foreground ml-auto"
                : "bg-secondary text-secondary-foreground"
            }
          `}
        >
          <p className="whitespace-pre-wrap">{message.content}</p>
        </div>

        {/* Tool call info */}
        {message.toolCall && (
          <div className="bg-muted/50 rounded-lg p-3 space-y-2 text-xs">
            <div className="flex items-center gap-2">
              <Wrench className="w-3 h-3 text-muted-foreground" />
              <span className="font-mono font-medium">
                {message.toolCall.name}
              </span>
              {message.toolCall.duration !== undefined && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                  <Clock className="w-2.5 h-2.5 mr-1" />
                  {formatDuration(message.toolCall.duration)}
                </Badge>
              )}
              {message.toolCall.result && (
                <Badge
                  variant={message.toolCall.result.isError ? "destructive" : "success"}
                  className="text-[10px] px-1.5 py-0"
                >
                  {message.toolCall.result.isError ? (
                    <XCircle className="w-2.5 h-2.5 mr-1" />
                  ) : (
                    <CheckCircle2 className="w-2.5 h-2.5 mr-1" />
                  )}
                  {message.toolCall.result.isError ? "Error" : "Success"}
                </Badge>
              )}
            </div>

            {/* Tool arguments */}
            <div className="font-mono text-muted-foreground bg-background/50 rounded p-2 overflow-x-auto">
              <pre className="text-[10px]">
                {JSON.stringify(message.toolCall.args, null, 2)}
              </pre>
            </div>

            {/* Tool result image */}
            {message.toolCall.result?.content.map((item, idx) => {
              if (item.type === "image") {
                return (
                  <div key={idx} className="mt-2">
                    <img
                      src={item.data}
                      alt="Processed result"
                      className="max-w-full h-auto rounded border border-border"
                    />
                  </div>
                );
              }
              return null;
            })}
          </div>
        )}

        {/* Timestamp */}
        <span className={`text-[10px] text-muted-foreground ${isUser ? "text-right" : ""}`}>
          {message.timestamp.toLocaleTimeString()}
        </span>
      </div>
    </div>
  );
}
