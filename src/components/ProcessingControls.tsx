import { useState, useCallback } from "react";
import {
  Contrast,
  CircleDot,
  Sparkles,
  Maximize,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Slider } from "./ui/slider";
import { Input } from "./ui/input";
import { processImageDirect } from "@/lib/image-processor";
import type { ProcessOptions } from "@/lib/types";

interface ProcessingControlsProps {
  imageDataUrl: string;
  isProcessing: boolean;
  onProcessingStart: () => void;
  onProcessingComplete: (dataUrl: string, operation: string, duration: number) => void;
  onProcessingError: (error: Error) => void;
}

export function ProcessingControls({
  imageDataUrl,
  isProcessing,
  onProcessingStart,
  onProcessingComplete,
  onProcessingError,
}: ProcessingControlsProps) {
  const [blurSigma, setBlurSigma] = useState(2);
  const [resizeWidth, setResizeWidth] = useState(800);
  const [resizeHeight, setResizeHeight] = useState(600);

  const handleProcess = useCallback(
    async (operation: ProcessOptions["operation"], params: number[] = []) => {
      onProcessingStart();
      const startTime = performance.now();

      try {
        const result = await processImageDirect(imageDataUrl, operation, params);
        const duration = performance.now() - startTime;
        onProcessingComplete(result.dataUrl, operation, duration);
      } catch (error) {
        onProcessingError(error instanceof Error ? error : new Error(String(error)));
      }
    },
    [imageDataUrl, onProcessingStart, onProcessingComplete, onProcessingError]
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Manual Controls</CardTitle>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Quick operations */}
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="outline"
            className="h-auto py-3 flex-col gap-1"
            disabled={isProcessing}
            onClick={() => handleProcess("grayscale")}
          >
            {isProcessing ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Contrast className="w-5 h-5" />
            )}
            <span className="text-xs">Grayscale</span>
          </Button>

          <Button
            variant="outline"
            className="h-auto py-3 flex-col gap-1"
            disabled={isProcessing}
            onClick={() => handleProcess("sharpen")}
          >
            {isProcessing ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Sparkles className="w-5 h-5" />
            )}
            <span className="text-xs">Sharpen</span>
          </Button>
        </div>

        {/* Blur with sigma control */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CircleDot className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">Blur</span>
            </div>
            <span className="text-sm text-muted-foreground">
              Sigma: {blurSigma.toFixed(1)}
            </span>
          </div>

          <Slider
            min={0.5}
            max={10}
            step={0.5}
            value={blurSigma}
            onValueChange={setBlurSigma}
            disabled={isProcessing}
          />

          <Button
            variant="outline"
            size="sm"
            className="w-full"
            disabled={isProcessing}
            onClick={() => handleProcess("blur", [blurSigma])}
          >
            {isProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <CircleDot className="w-4 h-4 mr-2" />
            )}
            Apply Blur
          </Button>
        </div>

        {/* Resize with dimension inputs */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Maximize className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium">Resize</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Width</label>
              <Input
                type="number"
                min={1}
                max={4096}
                value={resizeWidth}
                onChange={(e) => setResizeWidth(parseInt(e.target.value) || 1)}
                disabled={isProcessing}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Height</label>
              <Input
                type="number"
                min={1}
                max={4096}
                value={resizeHeight}
                onChange={(e) => setResizeHeight(parseInt(e.target.value) || 1)}
                disabled={isProcessing}
              />
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="w-full"
            disabled={isProcessing}
            onClick={() => handleProcess("resize", [resizeWidth, resizeHeight])}
          >
            {isProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <Maximize className="w-4 h-4 mr-2" />
            )}
            Resize to {resizeWidth}x{resizeHeight}
          </Button>
        </div>

        {/* Info */}
        <p className="text-xs text-muted-foreground text-center">
          All processing runs locally in WebAssembly. Your images never leave your browser.
        </p>
      </CardContent>
    </Card>
  );
}
