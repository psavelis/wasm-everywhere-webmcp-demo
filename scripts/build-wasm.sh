#!/bin/bash
# Build script for the WASM Component
# This script compiles the Rust code to a WASM Component and transpiles it to JavaScript

set -e

# Source cargo environment and ensure rustup's cargo is in PATH first
# This is important if Homebrew's cargo is also installed
if [ -f "$HOME/.cargo/env" ]; then
    source "$HOME/.cargo/env"
fi
export PATH="$HOME/.cargo/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
WASM_DIR="$PROJECT_ROOT/src/wasm-component"
OUTPUT_DIR="$PROJECT_ROOT/src/lib/generated"

echo "========================================"
echo "  WASM Component Build Script"
echo "========================================"
echo ""

# Check for required tools
check_tool() {
    if ! command -v "$1" &> /dev/null; then
        echo "Error: $1 is not installed."
        echo "Install with: $2"
        exit 1
    fi
}

check_tool "cargo" "https://rustup.rs"
check_tool "cargo-component" "cargo install cargo-component"

# Ensure the wasm32-wasip1 target is installed
if ! rustup target list --installed | grep -q "wasm32-wasip1"; then
    echo "Installing wasm32-wasip1 target..."
    rustup target add wasm32-wasip1
fi

# Create output directory
mkdir -p "$OUTPUT_DIR"

# Build the WASM component
echo "Step 1/2: Building WASM Component..."
cd "$WASM_DIR"
cargo component build --release

WASM_FILE="$WASM_DIR/target/wasm32-wasip1/release/demo_image_processor.wasm"

if [ ! -f "$WASM_FILE" ]; then
    echo "Error: WASM file not found at $WASM_FILE"
    exit 1
fi

echo "WASM component built successfully!"
echo "Size: $(du -h "$WASM_FILE" | cut -f1)"
echo ""

# Transpile to JavaScript
echo "Step 2/2: Transpiling to JavaScript with jco..."
cd "$PROJECT_ROOT"

npx @bytecodealliance/jco transpile \
    "$WASM_FILE" \
    -o "$OUTPUT_DIR" \
    --no-nodejs-compat \
    --instantiation async \
    --map 'demo:image-processor/processor=./processor.js'

echo ""
echo "========================================"
echo "  Build Complete!"
echo "========================================"
echo ""
echo "Output files:"
ls -la "$OUTPUT_DIR"
echo ""
echo "You can now run 'npm run dev' to start the development server."
