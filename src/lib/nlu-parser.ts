/**
 * Natural Language Understanding Parser
 *
 * A rule-based parser that extracts image processing intents from
 * natural language user input. This parser operates entirely offline
 * without any external API calls.
 */

import type { ParsedIntent, ProcessOptions } from "./types";

// ============================================================================
// Pattern Definitions
// ============================================================================

/**
 * Operation detection patterns
 * Each pattern maps keywords/phrases to an operation type
 */
const OPERATION_PATTERNS: Record<
  ProcessOptions["operation"],
  { patterns: RegExp[]; description: string }
> = {
  grayscale: {
    patterns: [
      /\b(grayscale|grey\s*scale|gray\s*scale)\b/i,
      /\b(black\s*(?:and|&|n)\s*white|b\s*(?:&|and)\s*w|b&w|bnw)\b/i,
      /\b(monochrome|mono)\b/i,
      /\b(desaturate|remove\s*colou?rs?)\b/i,
    ],
    description: "grayscale conversion",
  },
  blur: {
    patterns: [
      /\b(blur(?:ry|red)?|blurring)\b/i,
      /\b(soften|soft)\b/i,
      /\b(smooth(?:en|ing)?)\b/i,
      /\b(gaussian)\b/i,
      /\b(defocus|out\s*of\s*focus)\b/i,
    ],
    description: "blur effect",
  },
  sharpen: {
    patterns: [
      /\b(sharpen(?:ed|ing)?|sharp)\b/i,
      /\b(crisp(?:en|er)?)\b/i,
      /\b(enhance\s*(?:edges?|details?|clarity))\b/i,
      /\b((?:more|increase)\s*(?:detail|definition))\b/i,
      /\b(unblur)\b/i,
    ],
    description: "sharpen effect",
  },
  resize: {
    patterns: [
      /\b(resize|re-size)\b/i,
      /\b(scale|scaling)\b/i,
      /\b((?:change|set|make)\s*(?:the\s*)?(?:size|dimensions?))\b/i,
      /\b((?:make|set)\s*(?:it\s*)?\d+)/i,
      /\b(\d+\s*(?:x|×|by)\s*\d+)\b/i,
      /\b((?:width|height)\s*(?:to|=|:)?\s*\d+)/i,
      /\b(shrink|enlarge|bigger|smaller)\b/i,
    ],
    description: "resize operation",
  },
};

/**
 * Parameter extraction patterns
 */
const PARAM_PATTERNS = {
  // Dimension patterns: "800x600", "800 by 600", "800×600"
  dimensions: /(\d+)\s*(?:x|×|by)\s*(\d+)/i,

  // Single dimension with context: "width 800", "800px wide", "height to 600"
  widthOnly: /(?:width|wide|w)\s*(?:to|=|:)?\s*(\d+)/i,
  heightOnly: /(?:height|tall|h)\s*(?:to|=|:)?\s*(\d+)/i,

  // Blur sigma patterns: "sigma 3", "blur 2.5", "intensity 4"
  blurSigma:
    /(?:sigma|intensity|strength|amount|level|radius)\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)/i,

  // Generic number extraction (for blur if no explicit sigma)
  genericNumber: /\b(\d+(?:\.\d+)?)\b/g,

  // Percentage for resize: "50%", "scale to 75%"
  percentage: /(\d+)\s*%/,
};

// ============================================================================
// Parser Implementation
// ============================================================================

/**
 * Parse a user's natural language input to extract image processing intent.
 *
 * @param text - The user's natural language input
 * @returns ParsedIntent with detected operation, parameters, and confidence
 */
export function parseUserIntent(text: string): ParsedIntent {
  const normalizedText = text.toLowerCase().trim();

  // Check for each operation type
  for (const [operation, config] of Object.entries(OPERATION_PATTERNS)) {
    for (const pattern of config.patterns) {
      if (pattern.test(normalizedText)) {
        const params = extractParams(
          normalizedText,
          text,
          operation as ProcessOptions["operation"]
        );
        const confidence = calculateConfidence(normalizedText, operation);

        return {
          operation: operation as ProcessOptions["operation"],
          params,
          confidence,
          originalText: text,
          explanation: `Detected ${config.description}${
            params.length > 0 ? ` with params: [${params.join(", ")}]` : ""
          }`,
        };
      }
    }
  }

  // No operation detected
  return {
    operation: null,
    params: [],
    confidence: 0,
    originalText: text,
    explanation:
      "Could not detect a specific image operation. Try phrases like 'make it grayscale', 'blur with sigma 3', 'sharpen', or 'resize to 800x600'.",
  };
}

/**
 * Extract operation-specific parameters from the text
 */
function extractParams(
  normalizedText: string,
  originalText: string,
  operation: ProcessOptions["operation"]
): number[] {
  switch (operation) {
    case "resize":
      return extractResizeParams(normalizedText, originalText);
    case "blur":
      return extractBlurParams(normalizedText);
    default:
      return [];
  }
}

/**
 * Extract resize dimensions from text
 */
function extractResizeParams(normalizedText: string, originalText: string): number[] {
  // Try explicit dimensions first: "800x600"
  const dimMatch = originalText.match(PARAM_PATTERNS.dimensions);
  if (dimMatch) {
    return [parseInt(dimMatch[1], 10), parseInt(dimMatch[2], 10)];
  }

  // Try width only: "width 800" or "800 wide"
  const widthMatch = normalizedText.match(PARAM_PATTERNS.widthOnly);
  const heightMatch = normalizedText.match(PARAM_PATTERNS.heightOnly);

  if (widthMatch || heightMatch) {
    const width = widthMatch ? parseInt(widthMatch[1], 10) : 0;
    const height = heightMatch ? parseInt(heightMatch[1], 10) : 0;

    // If only one dimension, return both (will preserve aspect ratio)
    if (width && height) {
      return [width, height];
    } else if (width) {
      return [width, 0]; // 0 means auto-calculate
    } else if (height) {
      return [0, height];
    }
  }

  // Try percentage: "50%"
  const pctMatch = normalizedText.match(PARAM_PATTERNS.percentage);
  if (pctMatch) {
    // Return negative to indicate percentage
    return [-parseInt(pctMatch[1], 10)];
  }

  // Try to find any numbers that might be dimensions
  const numbers = [...originalText.matchAll(PARAM_PATTERNS.genericNumber)]
    .map((m) => parseInt(m[1], 10))
    .filter((n) => n >= 10 && n <= 10000); // Reasonable dimension range

  if (numbers.length >= 2) {
    return [numbers[0], numbers[1]];
  } else if (numbers.length === 1) {
    return [numbers[0], 0];
  }

  return [];
}

/**
 * Extract blur sigma parameter from text
 */
function extractBlurParams(normalizedText: string): number[] {
  // Try explicit sigma: "sigma 3"
  const sigmaMatch = normalizedText.match(PARAM_PATTERNS.blurSigma);
  if (sigmaMatch) {
    return [parseFloat(sigmaMatch[1])];
  }

  // Try to find a small number that could be sigma
  const numbers = [...normalizedText.matchAll(PARAM_PATTERNS.genericNumber)]
    .map((m) => parseFloat(m[1]))
    .filter((n) => n > 0 && n <= 20); // Reasonable sigma range

  if (numbers.length > 0) {
    return [numbers[0]];
  }

  // Default sigma
  return [2.0];
}

/**
 * Calculate confidence score based on match quality
 */
function calculateConfidence(
  text: string,
  operation: string
): number {
  const config = OPERATION_PATTERNS[operation as ProcessOptions["operation"]];
  let confidence = 0.7; // Base confidence

  // Check how many patterns match
  const matchCount = config.patterns.filter((p) => p.test(text)).length;
  if (matchCount > 1) {
    confidence += 0.1; // Multiple pattern matches increase confidence
  }

  // Check for explicit operation name
  if (text.includes(operation)) {
    confidence += 0.1;
  }

  // Check for conflicting operations (reduces confidence)
  let conflictCount = 0;
  for (const [op, cfg] of Object.entries(OPERATION_PATTERNS)) {
    if (op !== operation && cfg.patterns.some((p) => p.test(text))) {
      conflictCount++;
    }
  }
  if (conflictCount > 0) {
    confidence -= 0.2 * conflictCount;
  }

  return Math.max(0.3, Math.min(1.0, confidence));
}

/**
 * Parse multiple operations from a single input (chained operations)
 *
 * @param text - User input that may contain multiple operations
 * @returns Array of parsed intents
 */
export function parseMultipleIntents(text: string): ParsedIntent[] {
  const intents: ParsedIntent[] = [];

  // Split on common separators: "and", "then", ",", "+"
  const parts = text.split(/\s+(?:and|then|,|\+)\s+/i);

  for (const part of parts) {
    const intent = parseUserIntent(part.trim());
    if (intent.operation) {
      intents.push(intent);
    }
  }

  // If no intents found from splitting, try the whole text
  if (intents.length === 0) {
    const singleIntent = parseUserIntent(text);
    if (singleIntent.operation) {
      intents.push(singleIntent);
    }
  }

  return intents;
}

/**
 * Generate a human-readable description of what operations will be performed
 */
export function describeIntent(intent: ParsedIntent): string {
  if (!intent.operation) {
    return "No operation detected";
  }

  switch (intent.operation) {
    case "grayscale":
      return "Convert the image to grayscale (black and white)";
    case "blur": {
      const sigma = intent.params[0] || 2.0;
      return `Apply Gaussian blur with sigma ${sigma}`;
    }
    case "sharpen":
      return "Sharpen the image to enhance edges and details";
    case "resize": {
      const [w, h] = intent.params;
      if (w && h) {
        return `Resize the image to ${w}x${h} pixels`;
      } else if (w) {
        return `Resize the image to width ${w} pixels (height auto)`;
      } else if (h) {
        return `Resize the image to height ${h} pixels (width auto)`;
      }
      return "Resize the image";
    }
    default:
      return `Apply ${intent.operation} operation`;
  }
}
