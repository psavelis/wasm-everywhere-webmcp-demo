# WASM Everywhere + WebMCP Demo

<div align="center">


*One WASM Component. Zero backend changes. Instant MCP tool for AI agents.*

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)
[![Rust](https://img.shields.io/badge/Rust-2021-orange.svg)](https://www.rust-lang.org/)
[![React](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)

[Try the Live Demo](#) · [Documentation](docs/architecture.md) · [Report Bug](https://github.com/psavelis/wasm-everywhere-webmcp-demo/issues)

</div>

---

## The Vision

> *"What if any web application could become a first-class tool server for AI agents—with zero backend changes, complete privacy, and native performance?"*

This repository is the canonical demonstration of that future. Using the **WebAssembly Component Model** and the emerging **WebMCP** protocol, we show how a single Rust component can be:

- Compiled once, run anywhere (browser, edge, server)
- Automatically discoverable by AI agents via `navigator.modelContext`
- Completely sandboxed—your data never leaves the browser
- Type-safe across the JavaScript/Rust boundary

**WASM everywhere is no longer a dream—it's the foundation of the agentic web.**

---

## What This Demo Does

<div align="center">
<img src="docs/demo-screenshot.png" alt="Demo Screenshot" width="800"/>
</div>

Upload an image, then talk to the AI agent in natural language:

- *"Make this grayscale"*
- *"Blur it with sigma 5"*
- *"Sharpen the edges"*
- *"Resize to 800x600"*

The agent:
1. Parses your intent using a rule-based NLU
2. Discovers the `process_image` tool via WebMCP
3. Invokes the WASM component with your image
4. Returns the processed result—all in milliseconds, all in your browser

---

## Quick Start

**Prerequisites:** Node.js 22+, Rust (stable), cargo-component

```bash
# Clone the repository
git clone https://github.com/psavelis/wasm-everywhere-webmcp-demo.git
cd wasm-everywhere-webmcp-demo

# Install Rust tooling (if needed)
cargo install cargo-component
rustup target add wasm32-wasip1

# Install dependencies and build
npm install
npm run build:wasm

# Start the development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) and start chatting with the agent!

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                         Browser                                   │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────────────┐  │
│  │   React UI  │───▶│   WebMCP    │───▶│   WASM Component    │  │
│  │  AgentChat  │    │   Polyfill  │    │  (Image Processor)  │  │
│  └─────────────┘    └─────────────┘    └─────────────────────┘  │
│         │                  │                      │              │
│         │                  │                      │              │
│         ▼                  ▼                      ▼              │
│    User types         Tool discovery        Sandboxed Rust      │
│   "blur sigma 3"    via listTools()        image processing     │
└──────────────────────────────────────────────────────────────────┘
                              │
                    ┌─────────▼─────────┐
                    │   Your image      │
                    │   NEVER LEAVES    │
                    │   YOUR BROWSER    │
                    └───────────────────┘
```

### Key Components

| Component | Technology | Purpose |
|-----------|------------|---------|
| **WASM Component** | Rust + wit-bindgen | High-performance image processing |
| **WebMCP Polyfill** | TypeScript | `navigator.modelContext` API |
| **NLU Parser** | TypeScript | Rule-based intent extraction |
| **React UI** | React 19 + Tailwind | User interface |

See [docs/architecture.md](docs/architecture.md) for the full technical deep-dive.

---

## The WebMCP API

The demo implements the proposed `navigator.modelContext` API:

```typescript
// Register a tool (done automatically on app load)
navigator.modelContext.registerTool({
  name: "process_image",
  description: "High-performance image processor running in WASM",
  inputSchema: { /* JSON Schema */ },
  execute: async (args) => {
    // Load WASM component
    const processor = await loadWasmProcessor();
    // Process and return result
    return processor.process(args.image, args.options);
  }
});

// Discover tools (for agents)
const tools = navigator.modelContext.listTools();
// → [{ name: "process_image", description: "...", inputSchema: {...} }]

// Invoke a tool
const result = await navigator.modelContext.callTool("process_image", {
  imageData: "data:image/png;base64,...",
  operation: "blur",
  params: [3.0]
});
```

---

## Why This Matters

### 1. Privacy by Default
Your images are processed entirely in the browser. The WASM component has no network access, no file system access, no way to exfiltrate data. This is cryptographic-grade privacy without needing to trust any server.

### 2. Native Performance
The image processing runs at near-native speed thanks to WASM. Blur a 4K image in under 100ms—in your browser.

### 3. Universal Deployment
The same Rust component that runs in your browser can also run:
- On Cloudflare Workers or Vercel Edge
- In a Tauri desktop app
- On a server with Wasmtime
- In any MCP-compatible agent runtime

Write once, run anywhere.

### 4. Type-Safe Agent Integration
The WIT interface provides strong typing at the WASM boundary. Agents get JSON Schema validation, TypeScript gets generated types, and the Rust code has compile-time checks. No more "stringly-typed" agent tools.

---

## Project Structure

```
wasm-everywhere-webmcp-demo/
├── src/
│   ├── wasm-component/           # Rust WASM component
│   │   ├── wit/world.wit         # WIT interface definition
│   │   ├── Cargo.toml            # Rust dependencies
│   │   └── src/lib.rs            # Image processing implementation
│   │
│   ├── lib/                      # TypeScript library layer
│   │   ├── webmcp-polyfill.ts    # navigator.modelContext API
│   │   ├── wasm-loader.ts        # WASM instantiation
│   │   ├── image-processor.ts    # Tool registration
│   │   └── nlu-parser.ts         # Natural language parsing
│   │
│   └── components/               # React components
│       ├── AgentChat.tsx         # Chat interface
│       ├── ImagePreview.tsx      # Image comparison
│       └── ...
│
├── scripts/
│   └── build-wasm.sh             # WASM build script
│
├── docs/
│   └── architecture.md           # Technical documentation
│
└── .github/workflows/
    └── ci.yml                    # CI/CD pipeline
```

---

## Extending the Demo

### Add a New Operation

1. Update the WIT interface:
```wit
// In src/wasm-component/wit/world.wit
// Add to process-options operation enum
operation: string, // "grayscale" | "blur" | "sharpen" | "resize" | "sepia"
```

2. Implement in Rust:
```rust
// In src/wasm-component/src/lib.rs
"sepia" => apply_sepia(dynamic_img),
```

3. Update the NLU parser:
```typescript
// In src/lib/nlu-parser.ts
sepia: {
  patterns: [/\b(sepia|vintage|old\s*photo)\b/i],
  description: "sepia tone effect",
},
```

4. Rebuild: `npm run build:wasm`

### Create a New WASM Component

Follow the same pattern to create entirely new tools:

1. Define a WIT interface
2. Implement in Rust (or any WASM-targeting language)
3. Build with `cargo component build`
4. Transpile with `jco transpile`
5. Register with WebMCP

---

## Roadmap

- [ ] **More image operations**: Crop, rotate, filters, overlays
- [ ] **Multiple WASM components**: Demonstrate composition
- [ ] **Real LLM integration**: Optional Claude API for smarter NLU
- [ ] **Edge deployment guide**: Cloudflare Workers example
- [ ] **Tauri desktop app**: Same WASM, native desktop
- [ ] **WebGPU acceleration**: GPU-powered image processing

---

## Contributing

Contributions are welcome! Please read our contributing guidelines and submit PRs to the `main` branch.

---

## Acknowledgments

- [Bytecode Alliance](https://bytecodealliance.org/) for the Component Model
- [Anthropic](https://anthropic.com/) for MCP
- The Rust and WebAssembly communities

---

## License

MIT License - see [LICENSE](LICENSE) for details.

---

<div align="center">

**Built as the canonical demo for the WASM + WebMCP future**

*The agentic web starts here.*

</div>
