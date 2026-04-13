import { useState, useCallback, useRef, useEffect } from "react";
import { Send, Loader2, Bot, ImageIcon, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { ChatMessage } from "./ChatMessage";
import { parseUserIntent, describeIntent } from "@/lib/nlu-parser";
import { getModelContext } from "@/lib/webmcp-polyfill";
import { generateId } from "@/lib/utils";
import type {
  ChatMessage as ChatMessageType,
  ToolInvocation,
  ToolResult,
} from "@/lib/types";

interface AgentChatProps {
  imageDataUrl: string | null;
  onProcessingStart: () => void;
  onProcessingComplete: (dataUrl: string, operation: string, duration: number) => void;
  onProcessingError: (error: Error) => void;
  onToolInvocation: (invocation: ToolInvocation) => void;
  onToolUpdate: (id: string, updates: Partial<ToolInvocation>) => void;
}

const WELCOME_MESSAGE: ChatMessageType = {
  id: "welcome",
  role: "agent",
  content: `Hello! I'm your AI assistant. I can help you process images using the WebMCP tool system.

Try saying things like:
• "Make this image grayscale"
• "Blur the image with sigma 3"
• "Sharpen it"
• "Resize to 800x600"

Upload an image first, then tell me what you'd like to do!`,
  timestamp: new Date(),
};

export function AgentChat({
  imageDataUrl,
  onProcessingStart,
  onProcessingComplete,
  onProcessingError,
  onToolInvocation,
  onToolUpdate,
}: AgentChatProps) {
  const [messages, setMessages] = useState<ChatMessageType[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const addMessage = useCallback((message: Omit<ChatMessageType, "id" | "timestamp">) => {
    const newMessage: ChatMessageType = {
      ...message,
      id: generateId(),
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, newMessage]);
    return newMessage;
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!input.trim() || isProcessing) return;

      const userInput = input.trim();
      setInput("");

      // Add user message
      addMessage({ role: "user", content: userInput });

      // Check if we have an image
      if (!imageDataUrl) {
        addMessage({
          role: "agent",
          content:
            "Please upload an image first before I can process it. You can drag and drop an image or click the upload area on the left.",
        });
        return;
      }

      // Parse the user's intent
      const intent = parseUserIntent(userInput);

      if (!intent.operation) {
        addMessage({
          role: "agent",
          content: `${intent.explanation}\n\nI can help with: grayscale, blur, sharpen, and resize operations.`,
        });
        return;
      }

      // We have a valid operation!
      setIsProcessing(true);
      onProcessingStart();

      const description = describeIntent(intent);
      addMessage({
        role: "agent",
        content: `Got it! I'll ${description.toLowerCase()}.\n\nCalling the WebMCP tool...`,
      });

      // Create tool invocation record
      const invocationId = generateId();
      const invocation: ToolInvocation = {
        id: invocationId,
        toolName: "process_image",
        args: {
          imageData: imageDataUrl,
          operation: intent.operation,
          params: intent.params,
        },
        timestamp: new Date(),
        status: "pending",
      };
      onToolInvocation(invocation);

      try {
        const modelContext = getModelContext();
        const startTime = performance.now();

        const result: ToolResult = await modelContext.callTool("process_image", {
          imageData: imageDataUrl,
          operation: intent.operation,
          params: intent.params,
        });

        const duration = performance.now() - startTime;

        // Update tool invocation
        onToolUpdate(invocationId, {
          status: result.isError ? "error" : "success",
          result,
          duration,
        });

        if (result.isError) {
          const errorText = result.content.find((c) => c.type === "text");
          addMessage({
            role: "agent",
            content: `Something went wrong: ${errorText?.text || "Unknown error"}`,
            toolCall: {
              name: "process_image",
              args: { operation: intent.operation, params: intent.params },
              result,
              duration,
            },
          });
          onProcessingError(new Error(errorText?.text || "Processing failed"));
        } else {
          // Find the result image
          const imageContent = result.content.find((c) => c.type === "image");
          const textContent = result.content.find((c) => c.type === "text");

          if (imageContent && imageContent.type === "image") {
            addMessage({
              role: "agent",
              content: `Done! ${textContent?.text || "Image processed successfully."}`,
              toolCall: {
                name: "process_image",
                args: { operation: intent.operation, params: intent.params },
                result,
                duration,
              },
            });

            onProcessingComplete(imageContent.data, intent.operation, duration);
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);

        onToolUpdate(invocationId, {
          status: "error",
          error: errorMessage,
        });

        addMessage({
          role: "agent",
          content: `Failed to process the image: ${errorMessage}`,
        });

        onProcessingError(new Error(errorMessage));
      } finally {
        setIsProcessing(false);
      }
    },
    [
      input,
      isProcessing,
      imageDataUrl,
      addMessage,
      onProcessingStart,
      onProcessingComplete,
      onProcessingError,
      onToolInvocation,
      onToolUpdate,
    ]
  );

  return (
    <Card className="flex-1 flex flex-col min-h-0">
      <CardHeader className="pb-3 flex-shrink-0">
        <CardTitle className="text-lg flex items-center gap-2">
          <Bot className="w-5 h-5 text-violet-400" />
          Agent Chat
          {isProcessing && (
            <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
          )}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col min-h-0 pb-4">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2">
          {messages.map((message) => (
            <ChatMessage key={message.id} message={message} />
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* No image warning */}
        {!imageDataUrl && (
          <div className="flex items-center gap-2 p-2 mb-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg text-sm text-yellow-500">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>Upload an image to start processing</span>
          </div>
        )}

        {/* Input */}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                imageDataUrl
                  ? "Try: 'make it grayscale' or 'blur with sigma 5'"
                  : "Upload an image first..."
              }
              disabled={isProcessing}
              className="pr-10"
            />
            {imageDataUrl && (
              <ImageIcon className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-green-500" />
            )}
          </div>
          <Button type="submit" disabled={isProcessing || !input.trim()}>
            {isProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
