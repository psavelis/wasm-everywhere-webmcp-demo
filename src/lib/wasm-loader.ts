/**
 * WASM Component Loader
 *
 * This module handles the lazy loading and instantiation of the
 * WASM image processor component. It provides browser WASI shims
 * and caches the instance for subsequent calls.
 */

import type { WasmImage, ProcessOptions } from "./types";

// Type for the instantiated WASM component
interface WasmProcessorInstance {
  processor: {
    process(
      image: {
        data: Uint8Array;
        width: number;
        height: number;
        format: string;
      },
      options: { operation: string; params: Float32Array }
    ): {
      data: Uint8Array;
      width: number;
      height: number;
      format: string;
    };
  };
}

// Cached instance
let wasmInstance: WasmProcessorInstance | null = null;
let loadingPromise: Promise<WasmProcessorInstance> | null = null;

/**
 * Minimal WASI shims for browser environment
 * These provide stub implementations for WASI APIs that the
 * component model requires but our image processor doesn't actually use.
 */
function createWasiShims(): Record<string, unknown> {
  // Minimal streams implementation
  const createStream = () => ({
    read: () => new Uint8Array(0),
    write: (data: Uint8Array) => BigInt(data.length),
    blockingRead: () => new Uint8Array(0),
    blockingWriteAndFlush: (data: Uint8Array) => BigInt(data.length),
    subscribe: () => ({}),
  });

  return {
    "wasi:cli/environment@0.2.3": {
      getEnvironment: () => [],
      getArguments: () => [],
    },
    "wasi:cli/exit@0.2.3": {
      exit: () => {},
    },
    "wasi:cli/stderr@0.2.3": {
      getStderr: createStream,
    },
    "wasi:cli/stdin@0.2.3": {
      getStdin: createStream,
    },
    "wasi:cli/stdout@0.2.3": {
      getStdout: createStream,
    },
    "wasi:clocks/wall-clock@0.2.3": {
      now: () => ({
        seconds: BigInt(Math.floor(Date.now() / 1000)),
        nanoseconds: (Date.now() % 1000) * 1000000,
      }),
      resolution: () => ({
        seconds: BigInt(0),
        nanoseconds: 1000000,
      }),
    },
    "wasi:filesystem/preopens@0.2.3": {
      getDirectories: () => [],
    },
    "wasi:filesystem/types@0.2.3": {
      // Minimal filesystem types - not actually used by our component
    },
    "wasi:io/error@0.2.3": {
      Error: class {
        toDebugString() {
          return "IO Error";
        }
      },
    },
    "wasi:io/streams@0.2.3": {
      InputStream: class {
        read() {
          return new Uint8Array(0);
        }
        blockingRead() {
          return new Uint8Array(0);
        }
        subscribe() {
          return {};
        }
      },
      OutputStream: class {
        write(data: Uint8Array) {
          return BigInt(data.length);
        }
        blockingWriteAndFlush(data: Uint8Array) {
          return BigInt(data.length);
        }
        subscribe() {
          return {};
        }
      },
    },
  };
}

/**
 * Load and instantiate the WASM image processor component.
 *
 * This function lazily loads the WASM component on first call
 * and caches the instance for subsequent calls.
 *
 * @returns Promise resolving to the instantiated WASM processor
 */
export async function loadWasmProcessor(): Promise<WasmProcessorInstance> {
  // Return cached instance if available
  if (wasmInstance) {
    return wasmInstance;
  }

  // If already loading, wait for that promise
  if (loadingPromise) {
    return loadingPromise;
  }

  // Start loading
  loadingPromise = (async () => {
    try {
      console.log("[WASM] Loading image processor component...");
      const startTime = performance.now();

      // Dynamic import of the jco-generated module
      const module = await import("./generated/demo_image_processor.js");

      // Cache for compiled WASM modules
      const moduleCache = new Map<string, WebAssembly.Module>();

      // Function to load and compile core WASM modules
      const getCoreModule = async (path: string): Promise<WebAssembly.Module> => {
        // Check cache first
        if (moduleCache.has(path)) {
          return moduleCache.get(path)!;
        }

        // Construct the URL for the WASM file
        const wasmUrl = new URL(`./generated/${path}`, import.meta.url).href;

        console.log(`[WASM] Loading core module: ${path}`);
        const response = await fetch(wasmUrl);

        if (!response.ok) {
          throw new Error(`Failed to fetch WASM module ${path}: ${response.statusText}`);
        }

        // Compile the module
        const compiled = await WebAssembly.compileStreaming(response);
        moduleCache.set(path, compiled);

        return compiled;
      };

      // Create WASI shims
      const imports = createWasiShims();

      // Instantiate the component
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const instance = await (module as any).instantiate(getCoreModule, imports);

      const loadTime = performance.now() - startTime;
      console.log(`[WASM] Component loaded in ${loadTime.toFixed(2)}ms`);

      wasmInstance = instance as WasmProcessorInstance;
      return wasmInstance;
    } catch (error) {
      console.error("[WASM] Failed to load component:", error);
      loadingPromise = null; // Allow retry
      throw error;
    }
  })();

  return loadingPromise;
}

/**
 * Process an image using the WASM component.
 *
 * @param image - The input image with data, dimensions, and format
 * @param options - Processing options (operation and parameters)
 * @returns Promise resolving to the processed image
 */
export async function processImage(
  image: WasmImage,
  options: ProcessOptions
): Promise<WasmImage> {
  console.log("[WASM] processImage called with:", {
    dataLength: image.data.length,
    width: image.width,
    height: image.height,
    format: image.format,
    operation: options.operation,
    params: options.params,
  });

  const instance = await loadWasmProcessor();
  console.log("[WASM] Instance loaded:", instance);
  console.log("[WASM] Processor:", instance.processor);

  const startTime = performance.now();

  // Convert parameters to Float32Array for WASM
  const params = new Float32Array(options.params);

  try {
    // Call the WASM processor
    console.log("[WASM] Calling processor.process...");
    const result = instance.processor.process(
      {
        data: image.data,
        width: image.width,
        height: image.height,
        format: image.format,
      },
      {
        operation: options.operation,
        params,
      }
    );

    const processingTime = performance.now() - startTime;
    console.log(`[WASM] Processing completed in ${processingTime.toFixed(2)}ms`);
    console.log("[WASM] Result:", {
      dataLength: result.data.length,
      width: result.width,
      height: result.height,
      format: result.format,
    });

    return {
      data: new Uint8Array(result.data),
      width: result.width,
      height: result.height,
      format: result.format as "png" | "jpeg",
    };
  } catch (error) {
    console.error("[WASM] Processing error:", error);
    throw error;
  }
}

/**
 * Check if the WASM processor is loaded
 */
export function isWasmLoaded(): boolean {
  return wasmInstance !== null;
}

/**
 * Preload the WASM processor without blocking
 */
export function preloadWasmProcessor(): void {
  loadWasmProcessor().catch((error) => {
    console.warn("[WASM] Preload failed:", error);
  });
}
