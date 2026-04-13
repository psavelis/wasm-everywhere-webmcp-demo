import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { installWebMCPPolyfill } from "./lib/webmcp-polyfill";
import { registerImageProcessorTool } from "./lib/image-processor";
import { preloadWasmProcessor } from "./lib/wasm-loader";

// Initialize WebMCP polyfill before rendering
installWebMCPPolyfill();

// Register the image processor tool
registerImageProcessorTool();

// Preload WASM in the background
preloadWasmProcessor();

// Render the app
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
