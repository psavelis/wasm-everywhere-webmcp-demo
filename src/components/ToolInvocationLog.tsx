import { Wrench, Clock, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { formatDuration } from "@/lib/utils";
import type { ToolInvocation } from "@/lib/types";

interface ToolInvocationLogProps {
  invocations: ToolInvocation[];
}

export function ToolInvocationLog({ invocations }: ToolInvocationLogProps) {
  if (invocations.length === 0) {
    return (
      <Card className="flex-shrink-0">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Wrench className="w-5 h-5 text-muted-foreground" />
            WebMCP Tool Log
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            Tool invocations will appear here when the agent calls WebMCP tools.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="flex-shrink-0 max-h-[200px] overflow-hidden flex flex-col">
      <CardHeader className="pb-3 flex-shrink-0">
        <CardTitle className="text-lg flex items-center gap-2">
          <Wrench className="w-5 h-5 text-muted-foreground" />
          WebMCP Tool Log
          <Badge variant="secondary" className="ml-auto">
            {invocations.length}
          </Badge>
        </CardTitle>
      </CardHeader>

      <CardContent className="flex-1 overflow-y-auto space-y-2 pb-4">
        {invocations.map((invocation) => (
          <div
            key={invocation.id}
            className="flex items-start gap-3 p-2 rounded-lg bg-secondary/50 text-xs"
          >
            {/* Status icon */}
            <div className="flex-shrink-0 mt-0.5">
              {invocation.status === "pending" && (
                <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
              )}
              {invocation.status === "success" && (
                <CheckCircle2 className="w-4 h-4 text-green-400" />
              )}
              {invocation.status === "error" && (
                <XCircle className="w-4 h-4 text-red-400" />
              )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono font-medium text-foreground">
                  {invocation.toolName}
                </span>
                {invocation.duration !== undefined && (
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                    <Clock className="w-2.5 h-2.5 mr-1" />
                    {formatDuration(invocation.duration)}
                  </Badge>
                )}
                <span className="text-muted-foreground">
                  {invocation.timestamp.toLocaleTimeString()}
                </span>
              </div>

              {/* Args preview */}
              <div className="mt-1 font-mono text-muted-foreground truncate">
                {(() => {
                  const args = invocation.args as Record<string, unknown>;
                  const { imageData: _imageData, ...rest } = args;
                  return JSON.stringify(rest);
                })()}
              </div>

              {/* Error message */}
              {invocation.error && (
                <div className="mt-1 text-red-400">{invocation.error}</div>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
