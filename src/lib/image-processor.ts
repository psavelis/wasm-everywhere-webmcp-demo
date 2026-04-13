/**
 * Image Processor - WebMCP Tool Registration
 *
 * This module bridges the WASM image processor component with the WebMCP
 * tool system, registering it as a discoverable tool for AI agents.
 */

import { getModelContext, createInputSchema } from "./webmcp-polyfill";
import { processImage } from "./wasm-loader";
import type { WasmImage, ProcessOptions, ToolResult } from "./types";
import {
  dataUrlToUint8Array,
  uint8ArrayToDataUrl,
  getMimeType,
  getFormatFromMime,
} from "./utils";

/**
 * JSON Schema for the process_image tool input
 */
const imageProcessorSchema = createInputSchema({
  type: "object",
  properties: {
    imageData: {
      type: "string",
      description:
        "Base64-encoded image data URL (data:image/png;base64,... or data:image/jpeg;base64,...)",
    },
    operation: {
      type: "string",
      enum: ["grayscale", "blur", "sharpen", "resize"],
      description: "The image processing operation to perform",
    },
    params: {
      type: "array",
      items: { type: "number" },
      description:
        "Operation parameters: blur=[sigma], resize=[width,height]. Empty for grayscale/sharpen.",
      default: [],
    },
  },
  required: ["imageData", "operation"],
});

/**
 * Input type for the process_image tool
 */
interface ProcessImageInput {
  imageData: string; // base64 data URL
  operation: ProcessOptions["operation"];
  params?: number[];
}

/**
 * Parse image dimensions from a data URL
 */
async function getImageDimensions(
  dataUrl: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

/**
 * Execute the image processing tool
 */
async function executeImageProcessor(args: unknown): Promise<ToolResult> {
  const input = args as ProcessImageInput;

  // Validate input
  if (!input.imageData || !input.imageData.startsWith("data:image/")) {
    return {
      content: [
        {
          type: "text",
          text: "Error: Invalid image data. Expected a base64 data URL starting with 'data:image/'",
        },
      ],
      isError: true,
    };
  }

  // Extract format from data URL
  const mimeMatch = input.imageData.match(/data:(image\/\w+);/);
  if (!mimeMatch) {
    return {
      content: [
        { type: "text", text: "Error: Could not determine image format" },
      ],
      isError: true,
    };
  }

  const mimeType = mimeMatch[1];
  const format = getFormatFromMime(mimeType);

  try {
    // Get image dimensions
    const { width, height } = await getImageDimensions(input.imageData);

    // Convert data URL to Uint8Array
    const imageBytes = dataUrlToUint8Array(input.imageData);

    // Prepare WASM input
    const wasmImage: WasmImage = {
      data: imageBytes,
      width,
      height,
      format,
    };

    const options: ProcessOptions = {
      operation: input.operation,
      params: input.params || [],
    };

    // Process the image via WASM
    const result = await processImage(wasmImage, options);

    // Convert result back to data URL
    const resultMimeType = getMimeType(result.format);
    const resultDataUrl = uint8ArrayToDataUrl(result.data, resultMimeType);

    // Build response
    const operationDesc = {
      grayscale: "converted to grayscale",
      blur: `blurred with sigma=${options.params[0] || 2.0}`,
      sharpen: "sharpened",
      resize: `resized to ${result.width}x${result.height}`,
    }[input.operation];

    return {
      content: [
        {
          type: "text",
          text: `Image successfully ${operationDesc}. Original: ${width}x${height}, Result: ${result.width}x${result.height}`,
        },
        {
          type: "image",
          data: resultDataUrl,
          mimeType: resultMimeType,
        },
      ],
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [
        { type: "text", text: `Error processing image: ${errorMessage}` },
      ],
      isError: true,
    };
  }
}

/**
 * Register the image processor tool with WebMCP
 *
 * Call this function after installing the WebMCP polyfill to make
 * the image processor available to AI agents.
 */
export function registerImageProcessorTool(): void {
  const modelContext = getModelContext();

  modelContext.registerTool({
    name: "process_image",
    description: `High-performance image processor running entirely in WebAssembly.
Supports the following operations:
- grayscale: Convert image to black and white
- blur: Apply Gaussian blur (params: [sigma], default 2.0)
- sharpen: Enhance image edges and details
- resize: Change image dimensions (params: [width, height])

All processing happens client-side with zero network requests, ensuring complete privacy.
The WASM component is sandboxed and cannot access any data outside the provided image.`,
    inputSchema: imageProcessorSchema,
    execute: executeImageProcessor,
  });

  console.log("[ImageProcessor] Tool registered with WebMCP");
}

/**
 * Convenience function to process an image directly (without going through WebMCP)
 *
 * Useful for the manual controls in the UI
 */
export async function processImageDirect(
  imageDataUrl: string,
  operation: ProcessOptions["operation"],
  params: number[] = []
): Promise<{ dataUrl: string; width: number; height: number }> {
  // Get dimensions
  const { width, height } = await getImageDimensions(imageDataUrl);

  // Extract format
  const mimeMatch = imageDataUrl.match(/data:(image\/\w+);/);
  const mimeType = mimeMatch ? mimeMatch[1] : "image/png";
  const format = getFormatFromMime(mimeType);

  // Convert to bytes
  const imageBytes = dataUrlToUint8Array(imageDataUrl);

  // Process
  const result = await processImage(
    { data: imageBytes, width, height, format },
    { operation, params }
  );

  // Convert back
  const resultMimeType = getMimeType(result.format);
  const resultDataUrl = uint8ArrayToDataUrl(result.data, resultMimeType);

  return {
    dataUrl: resultDataUrl,
    width: result.width,
    height: result.height,
  };
}
