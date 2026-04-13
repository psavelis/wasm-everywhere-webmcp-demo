# Architecture Overview

This document details the technical architecture of the WASM Everywhere + WebMCP demo, explaining how the various components interact to enable AI agents to use WASM-powered tools in the browser.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              Browser Environment                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────────┐    ┌─────────────────────────────────────────┐   │
│  │     React App       │    │           WebMCP Polyfill               │   │
│  │  ┌───────────────┐  │    │  ┌─────────────────────────────────┐   │   │
│  │  │ AgentChat     │──────────→│ navigator.modelContext           │   │   │
│  │  │ Component     │  │    │  │  ├─ registerTool()               │   │   │
│  │  └───────────────┘  │    │  │  ├─ listTools()                  │   │   │
│  │         │           │    │  │  └─ callTool()                   │   │   │
│  │         │ NLU       │    │  └────────────────┬────────────────┘   │   │
│  │         ▼           │    │                   │                     │   │
│  │  ┌───────────────┐  │    └───────────────────┼─────────────────────┘   │
│  │  │ NLU Parser    │  │                        │                         │
│  │  │ (Rule-based)  │  │                        │                         │
│  │  └───────────────┘  │                        ▼                         │
│  │         │           │    ┌─────────────────────────────────────────┐   │
│  │         ▼           │    │        Image Processor Tool             │   │
│  │  ┌───────────────┐  │    │  ┌─────────────────────────────────┐   │   │
│  │  │ImagePreview   │←─────────│ execute() callback               │   │   │
│  │  │ Component     │  │    │  └────────────────┬────────────────┘   │   │
│  │  └───────────────┘  │    └───────────────────┼─────────────────────┘   │
│  └─────────────────────┘                        │                         │
│                                                 ▼                         │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │                        WASM Loader                                  │  │
│  │  ┌──────────────────────────────────────────────────────────────┐  │  │
│  │  │  jco-generated JavaScript bindings                           │  │  │
│  │  │  └─ instantiate() → WebAssembly.instantiateStreaming()       │  │  │
│  │  └────────────────────────────┬─────────────────────────────────┘  │  │
│  └───────────────────────────────┼────────────────────────────────────┘  │
│                                  ▼                                        │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │                    WASM Component (Sandboxed)                       │  │
│  │  ┌──────────────────────────────────────────────────────────────┐  │  │
│  │  │  demo:image-processor                                         │  │  │
│  │  │  ├─ process(image, options) → image                           │  │  │
│  │  │  │   ├─ grayscale()                                          │  │  │
│  │  │  │   ├─ blur(sigma)                                          │  │  │
│  │  │  │   ├─ sharpen()                                            │  │  │
│  │  │  │   └─ resize(w, h)                                         │  │  │
│  │  └──────────────────────────────────────────────────────────────┘  │  │
│  └────────────────────────────────────────────────────────────────────┘  │
│                                                                           │
└───────────────────────────────────────────────────────────────────────────┘
```

## Component Model & WIT

The WASM component uses the [WebAssembly Component Model](https://component-model.bytecodealliance.org/) with WIT (WebAssembly Interface Types) to define its interface.

### WIT Interface

```wit
package demo:image-processor@0.1.0;

interface processor {
    record image {
        data: list<u8>,
        width: u32,
        height: u32,
        format: string,
    }

    record process-options {
        operation: string,
        params: list<f32>,
    }

    process: func(image: image, options: process-options) -> image;
}

world image-processor {
    export processor;
}
```

### Benefits of Component Model

1. **Type Safety**: Strong typing at the WASM boundary
2. **Language Agnostic**: Can be implemented in any language that targets WASM
3. **Composable**: Components can be combined into larger systems
4. **Sandboxed**: No access to host unless explicitly granted

## WebMCP Integration

### Tool Registration

The WebMCP polyfill implements the proposed `navigator.modelContext` API:

```typescript
navigator.modelContext.registerTool({
  name: "process_image",
  description: "High-performance image processor...",
  inputSchema: {
    type: "object",
    properties: {
      imageData: { type: "string" },
      operation: { type: "string", enum: [...] },
      params: { type: "array" }
    }
  },
  execute: async (args) => { /* ... */ }
});
```

### Tool Discovery

Agents can discover available tools via:

```typescript
const tools = navigator.modelContext.listTools();
// Returns: [{ name, description, inputSchema }]
```

### Tool Invocation

```typescript
const result = await navigator.modelContext.callTool("process_image", {
  imageData: "data:image/png;base64,...",
  operation: "blur",
  params: [3.0]
});
```

## Build Pipeline

```
┌────────────────┐     ┌─────────────────────┐     ┌──────────────────┐
│   Rust Code    │     │  cargo component    │     │  WASM Component  │
│   (lib.rs)     │────▶│      build         │────▶│    (.wasm)       │
└────────────────┘     └─────────────────────┘     └────────┬─────────┘
                                                            │
┌────────────────┐     ┌─────────────────────┐              │
│  TypeScript    │     │    jco transpile    │◀─────────────┘
│   bindings     │◀────│                     │
└────────────────┘     └─────────────────────┘
        │
        ▼
┌────────────────────────────────────────────────────────────┐
│                        Vite Build                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐ │
│  │ React App    │  │ WASM Binary  │  │ jco bindings     │ │
│  └──────────────┘  └──────────────┘  └──────────────────┘ │
└────────────────────────────────────────────────────────────┘
        │
        ▼
┌────────────────┐
│    dist/       │
│  ├─ index.html │
│  ├─ assets/    │
│  └─ wasm/      │
└────────────────┘
```

## Data Flow

### Image Processing Request

1. **User Input**: User types "blur the image with sigma 5"
2. **NLU Parsing**: Rule-based parser extracts intent
   ```typescript
   { operation: "blur", params: [5.0], confidence: 0.9 }
   ```
3. **Tool Call**: AgentChat calls WebMCP
   ```typescript
   await navigator.modelContext.callTool("process_image", {...});
   ```
4. **WASM Execution**:
   - Image data converted to Uint8Array
   - Passed to WASM component
   - Rust processes the image
   - Result returned as Uint8Array
5. **Response**: Base64 data URL returned to React component

### Timing Characteristics

| Operation | Typical Time | Notes |
|-----------|--------------|-------|
| WASM Load (cold) | 50-150ms | First load, cached after |
| WASM Load (warm) | <1ms | From cache |
| Grayscale | 5-20ms | Depends on image size |
| Blur | 20-100ms | O(n) with kernel size |
| Sharpen | 10-40ms | Fixed kernel |
| Resize | 10-50ms | Lanczos3 filter |

## Security Model

### WASM Sandboxing

The WASM component runs in a secure sandbox:

- **No file system access**: Cannot read/write local files
- **No network access**: Cannot make HTTP requests
- **No DOM access**: Cannot manipulate the page
- **Memory isolation**: Own linear memory space
- **Capability-based**: Only has capabilities explicitly passed

### Data Privacy

```
User's Image → Browser Memory → WASM Sandbox → Browser Memory → User
                    │                                │
                    └── Never leaves the browser ────┘
```

- Images are never uploaded to any server
- All processing happens in the browser
- No telemetry or tracking of image content

## File Structure

```
src/
├── lib/
│   ├── types.ts           # Shared TypeScript types
│   ├── webmcp-polyfill.ts # navigator.modelContext implementation
│   ├── wasm-loader.ts     # WASM instantiation & caching
│   ├── image-processor.ts # Tool registration & execution
│   ├── nlu-parser.ts      # Natural language intent parsing
│   └── generated/         # jco-generated WASM bindings
│
├── wasm-component/
│   ├── wit/world.wit      # WIT interface definition
│   ├── Cargo.toml         # Rust dependencies
│   └── src/lib.rs         # Image processing implementation
│
└── components/
    ├── AgentChat.tsx      # Chat interface
    ├── ImagePreview.tsx   # Before/after comparison
    └── ...
```

## Future Enhancements

### WASI Preview 2

When WASI Preview 2 becomes widely available:

- **Async I/O**: Non-blocking operations
- **Sockets**: Potential for local network access (with permission)
- **Threading**: True multi-threading for better performance

### WebMCP Standardization

As WebMCP becomes a web standard:

- **Native Browser Support**: No polyfill needed
- **Cross-Origin Tools**: Secure tool sharing between sites
- **Permission Model**: User-controlled tool access

### Edge Deployment

The same WASM component can run:

- **Browser**: As demonstrated
- **Edge Functions**: Cloudflare Workers, Vercel Edge
- **Desktop**: Tauri, Electron
- **Server**: Wasmtime, WasmEdge
