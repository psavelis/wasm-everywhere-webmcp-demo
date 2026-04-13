import { useCallback, useState } from "react";
import { Upload, Image as ImageIcon, AlertCircle } from "lucide-react";
import { Card, CardContent } from "./ui/card";
import { Button } from "./ui/button";
import { fileToDataUrl } from "@/lib/utils";

interface ImageUploaderProps {
  onImageUpload: (file: File, dataUrl: string) => void;
}

const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/jpg"];
const MAX_SIZE = 10 * 1024 * 1024; // 10MB

export function ImageUploader({ onImageUpload }: ImageUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateAndUpload = useCallback(
    async (file: File) => {
      setError(null);

      // Validate type
      if (!ACCEPTED_TYPES.includes(file.type)) {
        setError("Please upload a PNG or JPEG image");
        return;
      }

      // Validate size
      if (file.size > MAX_SIZE) {
        setError("Image must be less than 10MB");
        return;
      }

      try {
        const dataUrl = await fileToDataUrl(file);
        onImageUpload(file, dataUrl);
      } catch {
        setError("Failed to read the image file");
      }
    },
    [onImageUpload]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const file = e.dataTransfer.files[0];
      if (file) {
        validateAndUpload(file);
      }
    },
    [validateAndUpload]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        validateAndUpload(file);
      }
    },
    [validateAndUpload]
  );

  const handleSampleImage = useCallback(async () => {
    try {
      // Load a sample image from public folder
      const response = await fetch("/sample-images/landscape.jpg");
      const blob = await response.blob();
      const file = new File([blob], "sample.jpg", { type: "image/jpeg" });
      const dataUrl = await fileToDataUrl(file);
      onImageUpload(file, dataUrl);
    } catch {
      setError("Failed to load sample image");
    }
  }, [onImageUpload]);

  return (
    <Card className="h-full">
      <CardContent className="p-6 h-full">
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`
            relative h-full min-h-[400px] rounded-lg border-2 border-dashed
            transition-colors cursor-pointer
            flex flex-col items-center justify-center gap-4
            ${
              isDragging
                ? "border-primary bg-primary/5"
                : "border-border hover:border-muted-foreground/50"
            }
          `}
        >
          <input
            type="file"
            accept={ACCEPTED_TYPES.join(",")}
            onChange={handleFileInput}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />

          <div className="flex flex-col items-center gap-4 pointer-events-none">
            <div
              className={`
              p-4 rounded-full bg-secondary
              ${isDragging ? "animate-pulse-slow" : ""}
            `}
            >
              {isDragging ? (
                <Upload className="w-8 h-8 text-primary" />
              ) : (
                <ImageIcon className="w-8 h-8 text-muted-foreground" />
              )}
            </div>

            <div className="text-center">
              <p className="text-lg font-medium text-foreground">
                {isDragging ? "Drop your image here" : "Upload an image"}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Drag and drop or click to select
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                PNG or JPEG, max 10MB
              </p>
            </div>

            {error && (
              <div className="flex items-center gap-2 text-destructive text-sm">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}
          </div>

          <div className="pointer-events-auto mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                handleSampleImage();
              }}
            >
              Or try a sample image
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
