import { useState, useCallback } from "react";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { ImageUploader } from "./components/ImageUploader";
import { ImagePreview } from "./components/ImagePreview";
import { ProcessingControls } from "./components/ProcessingControls";
import { AgentChat } from "./components/AgentChat";
import { ToolInvocationLog } from "./components/ToolInvocationLog";
import type { ImageState, ToolInvocation } from "./lib/types";

function App() {
  const [imageState, setImageState] = useState<ImageState>({
    original: null,
    processed: null,
    originalFile: null,
    isProcessing: false,
    lastOperation: null,
    processingTime: null,
  });

  const [toolInvocations, setToolInvocations] = useState<ToolInvocation[]>([]);

  const handleImageUpload = useCallback((file: File, dataUrl: string) => {
    setImageState({
      original: dataUrl,
      processed: null,
      originalFile: file,
      isProcessing: false,
      lastOperation: null,
      processingTime: null,
    });
  }, []);

  const handleProcessingStart = useCallback(() => {
    setImageState((prev) => ({ ...prev, isProcessing: true }));
  }, []);

  const handleProcessingComplete = useCallback(
    (processedDataUrl: string, operation: string, duration: number) => {
      setImageState((prev) => ({
        ...prev,
        processed: processedDataUrl,
        isProcessing: false,
        lastOperation: operation,
        processingTime: duration,
      }));
    },
    []
  );

  const handleProcessingError = useCallback(() => {
    setImageState((prev) => ({ ...prev, isProcessing: false }));
  }, []);

  const handleToolInvocation = useCallback((invocation: ToolInvocation) => {
    setToolInvocations((prev) => [invocation, ...prev].slice(0, 50)); // Keep last 50
  }, []);

  const handleToolUpdate = useCallback(
    (id: string, updates: Partial<ToolInvocation>) => {
      setToolInvocations((prev) =>
        prev.map((inv) => (inv.id === id ? { ...inv, ...updates } : inv))
      );
    },
    []
  );

  const handleClearImage = useCallback(() => {
    setImageState({
      original: null,
      processed: null,
      originalFile: null,
      isProcessing: false,
      lastOperation: null,
      processingTime: null,
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1 container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
          {/* Left Panel: Image Processing */}
          <div className="space-y-6">
            {!imageState.original ? (
              <ImageUploader onImageUpload={handleImageUpload} />
            ) : (
              <>
                <ImagePreview
                  original={imageState.original}
                  processed={imageState.processed}
                  isProcessing={imageState.isProcessing}
                  lastOperation={imageState.lastOperation}
                  processingTime={imageState.processingTime}
                  onClear={handleClearImage}
                />
                <ProcessingControls
                  imageDataUrl={imageState.original}
                  isProcessing={imageState.isProcessing}
                  onProcessingStart={handleProcessingStart}
                  onProcessingComplete={handleProcessingComplete}
                  onProcessingError={handleProcessingError}
                />
              </>
            )}
          </div>

          {/* Right Panel: Agent Chat & Tool Log */}
          <div className="space-y-6 flex flex-col h-[calc(100vh-12rem)]">
            <AgentChat
              imageDataUrl={imageState.original}
              onProcessingStart={handleProcessingStart}
              onProcessingComplete={handleProcessingComplete}
              onProcessingError={handleProcessingError}
              onToolInvocation={handleToolInvocation}
              onToolUpdate={handleToolUpdate}
            />
            <ToolInvocationLog invocations={toolInvocations} />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default App;
