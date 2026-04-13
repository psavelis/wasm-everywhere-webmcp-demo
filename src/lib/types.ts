/**
 * Core type definitions for the WASM Everywhere WebMCP Demo
 */

// ============================================================================
// Image Types (matching WIT interface)
// ============================================================================

export interface WasmImage {
  data: Uint8Array;
  width: number;
  height: number;
  format: "png" | "jpeg";
}

export interface ProcessOptions {
  operation: "grayscale" | "blur" | "sharpen" | "resize";
  params: number[];
}

// ============================================================================
// WebMCP Types
// ============================================================================

export interface JSONSchema {
  type?: string;
  properties?: Record<string, JSONSchema>;
  required?: string[];
  items?: JSONSchema;
  enum?: unknown[];
  description?: string;
  default?: unknown;
  minimum?: number;
  maximum?: number;
}

export interface ModelContextTool {
  name: string;
  description: string;
  inputSchema: JSONSchema;
  execute: (args: unknown, client: ModelContextClient) => Promise<ToolResult>;
}

export interface ToolMetadata {
  name: string;
  description: string;
  inputSchema: JSONSchema;
}

export interface ToolResult {
  content: ToolResultContent[];
  isError?: boolean;
}

export type ToolResultContent =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: string };

export interface ModelContextClient {
  requestUserInteraction: (callback: () => Promise<void>) => Promise<void>;
}

export interface ModelContext {
  registerTool(tool: ModelContextTool): void;
  unregisterTool(name: string): void;
  listTools(): ToolMetadata[];
  callTool(name: string, args: unknown): Promise<ToolResult>;
  clearContext(): void;
}

// ============================================================================
// NLU Parser Types
// ============================================================================

export interface ParsedIntent {
  operation: ProcessOptions["operation"] | null;
  params: number[];
  confidence: number;
  originalText: string;
  explanation?: string;
}

// ============================================================================
// Application State Types
// ============================================================================

export interface ImageState {
  original: string | null; // base64 data URL
  processed: string | null; // base64 data URL
  originalFile: File | null;
  isProcessing: boolean;
  lastOperation: string | null;
  processingTime: number | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "agent" | "system";
  content: string;
  timestamp: Date;
  toolCall?: {
    name: string;
    args: unknown;
    result?: ToolResult;
    duration?: number;
  };
}

export interface ToolInvocation {
  id: string;
  toolName: string;
  args: unknown;
  timestamp: Date;
  duration?: number;
  status: "pending" | "success" | "error";
  result?: ToolResult;
  error?: string;
}

// ============================================================================
// Global Type Augmentation
// ============================================================================

declare global {
  interface Navigator {
    modelContext?: ModelContext;
  }

  interface WindowEventMap {
    "webmcp:tool-registered": CustomEvent<{ name: string }>;
    "webmcp:tool-unregistered": CustomEvent<{ name: string }>;
    "webmcp:tool-invoked": CustomEvent<{
      id: string;
      name: string;
      args: unknown;
    }>;
    "webmcp:tool-completed": CustomEvent<{
      id: string;
      name: string;
      result: ToolResult;
      duration: number;
    }>;
    "webmcp:tool-error": CustomEvent<{
      id: string;
      name: string;
      error: string;
    }>;
  }
}

export {};
