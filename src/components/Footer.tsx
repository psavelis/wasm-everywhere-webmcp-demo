import { Heart, ExternalLink } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card py-4">
      <div className="container mx-auto px-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            Built with <Heart className="w-4 h-4 text-red-500 fill-red-500" /> to demonstrate the future of agentic web
          </div>

          <div className="flex items-center gap-4">
            <a
              href="https://component-model.bytecodealliance.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:text-foreground transition-colors"
            >
              Component Model
              <ExternalLink className="w-3 h-3" />
            </a>
            <span className="text-border">|</span>
            <a
              href="https://modelcontextprotocol.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:text-foreground transition-colors"
            >
              MCP
              <ExternalLink className="w-3 h-3" />
            </a>
            <span className="text-border">|</span>
            <a
              href="https://webassembly.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:text-foreground transition-colors"
            >
              WebAssembly
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
