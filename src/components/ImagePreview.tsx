import { useState } from "react";
import { Download, X, Loader2, Clock, ArrowLeftRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Slider } from "./ui/slider";
import { formatDuration } from "@/lib/utils";

interface ImagePreviewProps {
  original: string;
  processed: string | null;
  isProcessing: boolean;
  lastOperation: string | null;
  processingTime: number | null;
  onClear: () => void;
}

export function ImagePreview({
  original,
  processed,
  isProcessing,
  lastOperation,
  processingTime,
  onClear,
}: ImagePreviewProps) {
  const [comparisonPosition, setComparisonPosition] = useState(50);
  const [viewMode, setViewMode] = useState<"comparison" | "side-by-side">(
    "comparison"
  );

  const handleDownload = () => {
    if (!processed) return;

    const link = document.createElement("a");
    link.href = processed;
    link.download = `processed-${Date.now()}.${
      processed.includes("image/png") ? "png" : "jpg"
    }`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const displayImage = processed || original;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            Image Preview
            {isProcessing && (
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            )}
          </CardTitle>

          <div className="flex items-center gap-2">
            {lastOperation && (
              <Badge variant="secondary">{lastOperation}</Badge>
            )}
            {processingTime !== null && (
              <Badge variant="outline" className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatDuration(processingTime)}
              </Badge>
            )}
            <Button variant="ghost" size="icon" onClick={onClear}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Image display */}
        <div className="relative aspect-video bg-secondary rounded-lg overflow-hidden">
          {processed && viewMode === "comparison" ? (
            // Comparison slider view
            <div className="relative w-full h-full">
              {/* Original image (full width, clipped) */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - comparisonPosition}% 0 0)` }}
              >
                <img
                  src={original}
                  alt="Original"
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Processed image (full width, clipped from left) */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 0 0 ${comparisonPosition}%)` }}
              >
                <img
                  src={processed}
                  alt="Processed"
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Divider line */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg"
                style={{ left: `${comparisonPosition}%` }}
              >
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white shadow-lg flex items-center justify-center">
                  <ArrowLeftRight className="w-4 h-4 text-gray-700" />
                </div>
              </div>

              {/* Labels */}
              <div className="absolute top-2 left-2 px-2 py-1 bg-black/50 rounded text-xs text-white">
                Original
              </div>
              <div className="absolute top-2 right-2 px-2 py-1 bg-black/50 rounded text-xs text-white">
                Processed
              </div>
            </div>
          ) : processed && viewMode === "side-by-side" ? (
            // Side by side view
            <div className="grid grid-cols-2 gap-2 h-full p-2">
              <div className="relative">
                <img
                  src={original}
                  alt="Original"
                  className="w-full h-full object-contain"
                />
                <div className="absolute top-2 left-2 px-2 py-1 bg-black/50 rounded text-xs text-white">
                  Original
                </div>
              </div>
              <div className="relative">
                <img
                  src={processed}
                  alt="Processed"
                  className="w-full h-full object-contain"
                />
                <div className="absolute top-2 right-2 px-2 py-1 bg-black/50 rounded text-xs text-white">
                  Processed
                </div>
              </div>
            </div>
          ) : (
            // Single image view
            <img
              src={displayImage}
              alt="Preview"
              className="w-full h-full object-contain"
            />
          )}

          {/* Processing overlay */}
          {isProcessing && (
            <div className="absolute inset-0 bg-background/50 backdrop-blur-sm flex items-center justify-center">
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <span className="text-sm font-medium">Processing...</span>
              </div>
            </div>
          )}
        </div>

        {/* Controls */}
        {processed && (
          <div className="space-y-3">
            {viewMode === "comparison" && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground w-16">
                  Original
                </span>
                <Slider
                  min={0}
                  max={100}
                  step={1}
                  value={comparisonPosition}
                  onValueChange={setComparisonPosition}
                  className="flex-1"
                />
                <span className="text-xs text-muted-foreground w-16 text-right">
                  Processed
                </span>
              </div>
            )}

            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                <Button
                  variant={viewMode === "comparison" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setViewMode("comparison")}
                >
                  Slider
                </Button>
                <Button
                  variant={viewMode === "side-by-side" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setViewMode("side-by-side")}
                >
                  Side by Side
                </Button>
              </div>

              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download className="w-4 h-4 mr-1" />
                Download
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
