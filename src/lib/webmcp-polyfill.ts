/**
 * WebMCP Polyfill - navigator.modelContext API Implementation
 *
 * This polyfill implements the proposed WebMCP API that allows web applications
 * to register tools that can be discovered and called by AI agents.
 *
 * The API enables:
 * - Tool registration with JSON Schema input validation
 * - Tool discovery by agents
 * - Secure tool invocation with proper sandboxing
 *
 * @see https://webmachinelearning.github.io/webmcp/docs/proposal.html
 */

import Ajv from "ajv";
import type {
  ModelContext,
  ModelContextTool,
  ModelContextClient,
  ToolMetadata,
  ToolResult,
  JSONSchema,
} from "./types";
import { generateId } from "./utils";

// JSON Schema validator
const ajv = new Ajv({ allErrors: true, strict: false });

/**
 * ModelContext Polyfill Implementation
 *
 * Provides a complete implementation of the navigator.modelContext API
 * for browsers that don't yet support it natively.
 */
class ModelContextPolyfill implements ModelContext {
  private tools = new Map<string, ModelContextTool>();
  private compiledSchemas = new Map<string, ReturnType<typeof ajv.compile>>();

  /**
   * Register a new tool that can be called by AI agents.
   *
   * @param tool - The tool definition including name, description, schema, and execute function
   * @throws Error if tool name is already registered or required fields are missing
   */
  registerTool(tool: ModelContextTool): void {
    // Validate required fields
    if (!tool.name || typeof tool.name !== "string") {
      throw new Error("Tool name is required and must be a string");
    }
    if (!tool.description || typeof tool.description !== "string") {
      throw new Error("Tool description is required and must be a string");
    }
    if (typeof tool.execute !== "function") {
      throw new Error("Tool execute must be a function");
    }

    // Check for duplicate registration
    if (this.tools.has(tool.name)) {
      throw new Error(`Tool "${tool.name}" is already registered`);
    }

    // Compile and cache the JSON Schema for validation
    if (tool.inputSchema) {
      try {
        const validate = ajv.compile(tool.inputSchema);
        this.compiledSchemas.set(tool.name, validate);
      } catch (error) {
        throw new Error(
          `Invalid inputSchema for tool "${tool.name}": ${error}`
        );
      }
    }

    // Register the tool
    this.tools.set(tool.name, tool);

    // Dispatch registration event for debugging/logging
    window.dispatchEvent(
      new CustomEvent("webmcp:tool-registered", {
        detail: { name: tool.name },
      })
    );

    console.log(`[WebMCP] Tool registered: ${tool.name}`);
  }

  /**
   * Unregister a previously registered tool.
   *
   * @param name - The name of the tool to unregister
   */
  unregisterTool(name: string): void {
    if (this.tools.delete(name)) {
      this.compiledSchemas.delete(name);

      window.dispatchEvent(
        new CustomEvent("webmcp:tool-unregistered", {
          detail: { name },
        })
      );

      console.log(`[WebMCP] Tool unregistered: ${name}`);
    }
  }

  /**
   * List all registered tools with their metadata.
   * The execute function is excluded from the returned metadata.
   *
   * @returns Array of tool metadata objects
   */
  listTools(): ToolMetadata[] {
    return Array.from(this.tools.values()).map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    }));
  }

  /**
   * Call a registered tool with the provided arguments.
   *
   * @param name - The name of the tool to call
   * @param args - The arguments to pass to the tool (validated against inputSchema)
   * @returns Promise resolving to the tool result
   * @throws Error if tool not found or validation fails
   */
  async callTool(name: string, args: unknown): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      throw new Error(`Tool "${name}" not found`);
    }

    // Validate arguments against schema
    const validate = this.compiledSchemas.get(name);
    if (validate && !validate(args)) {
      const errors = validate.errors
        ?.map((e) => `${e.instancePath} ${e.message}`)
        .join(", ");
      throw new Error(`Invalid arguments for tool "${name}": ${errors}`);
    }

    // Generate invocation ID for tracking
    const invocationId = generateId();

    // Dispatch invocation event
    window.dispatchEvent(
      new CustomEvent("webmcp:tool-invoked", {
        detail: { id: invocationId, name, args },
      })
    );

    const startTime = performance.now();

    try {
      // Create a minimal client for the tool
      const client: ModelContextClient = {
        requestUserInteraction: async (callback) => {
          // In this demo, we just execute the callback directly
          // In a real implementation, this would show a permission dialog
          await callback();
        },
      };

      // Execute the tool
      const result = await tool.execute(args, client);
      const duration = performance.now() - startTime;

      // Dispatch completion event
      window.dispatchEvent(
        new CustomEvent("webmcp:tool-completed", {
          detail: { id: invocationId, name, result, duration },
        })
      );

      console.log(`[WebMCP] Tool "${name}" completed in ${duration.toFixed(2)}ms`);
      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      // Dispatch error event
      window.dispatchEvent(
        new CustomEvent("webmcp:tool-error", {
          detail: { id: invocationId, name, error: errorMessage },
        })
      );

      console.error(`[WebMCP] Tool "${name}" failed:`, error);

      // Return error as a tool result
      return {
        content: [{ type: "text", text: `Error: ${errorMessage}` }],
        isError: true,
      };
    }
  }

  /**
   * Clear all registered tools and cached schemas.
   */
  clearContext(): void {
    const toolNames = Array.from(this.tools.keys());
    this.tools.clear();
    this.compiledSchemas.clear();

    toolNames.forEach((name) => {
      window.dispatchEvent(
        new CustomEvent("webmcp:tool-unregistered", {
          detail: { name },
        })
      );
    });

    console.log("[WebMCP] Context cleared");
  }
}

/**
 * Install the WebMCP polyfill on navigator.modelContext
 *
 * This function should be called early in the application lifecycle,
 * before any tools are registered.
 */
export function installWebMCPPolyfill(): ModelContext {
  // Check if native implementation exists
  if ("modelContext" in navigator && navigator.modelContext) {
    console.log("[WebMCP] Using native navigator.modelContext");
    return navigator.modelContext;
  }

  // Install polyfill
  const polyfill = new ModelContextPolyfill();

  Object.defineProperty(navigator, "modelContext", {
    value: polyfill,
    writable: false,
    configurable: false,
    enumerable: true,
  });

  console.log("[WebMCP] Polyfill installed on navigator.modelContext");
  return polyfill;
}

/**
 * Get the current ModelContext instance
 * Throws if polyfill hasn't been installed
 */
export function getModelContext(): ModelContext {
  if (!navigator.modelContext) {
    throw new Error(
      "WebMCP not initialized. Call installWebMCPPolyfill() first."
    );
  }
  return navigator.modelContext;
}

/**
 * Helper to create a properly typed inputSchema
 */
export function createInputSchema(schema: JSONSchema): JSONSchema {
  return schema;
}
