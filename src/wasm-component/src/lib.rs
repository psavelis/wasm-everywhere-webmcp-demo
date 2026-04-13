//! High-performance Image Processor WASM Component
//!
//! This module implements the image processing interface defined in the WIT file,
//! providing grayscale, blur, sharpen, and resize operations that run entirely
//! in the browser via WebAssembly.

#[allow(warnings)]
mod bindings;

use bindings::exports::demo::image_processor::processor::{Guest, Image, ProcessOptions};
use image::{DynamicImage, GenericImageView, ImageFormat, ImageReader};
use std::io::Cursor;

struct Component;

impl Guest for Component {
    /// Process an image with the specified operation and parameters.
    ///
    /// # Arguments
    /// * `img` - The input image with raw bytes, dimensions, and format
    /// * `options` - Processing options including operation type and parameters
    ///
    /// # Returns
    /// A new Image with the transformation applied
    fn process(img: Image, options: ProcessOptions) -> Image {
        // Decode the input image from raw bytes
        let dynamic_img = match decode_image(&img.data, &img.format) {
            Ok(img) => img,
            Err(_) => {
                // Return the original image if decoding fails
                return img;
            }
        };

        // Apply the requested operation
        let processed = match options.operation.as_str() {
            "grayscale" => apply_grayscale(dynamic_img),
            "blur" => {
                let sigma = options.params.first().copied().unwrap_or(2.0);
                apply_blur(dynamic_img, sigma)
            }
            "sharpen" => apply_sharpen(dynamic_img),
            "resize" => {
                let width = options.params.first().map(|v| *v as u32).unwrap_or(img.width);
                let height = options.params.get(1).map(|v| *v as u32).unwrap_or(img.height);
                apply_resize(dynamic_img, width, height)
            }
            _ => dynamic_img, // Unknown operation, return unchanged
        };

        // Encode the result back to bytes
        encode_image(processed, &img.format)
    }
}

/// Decode image bytes into a DynamicImage
fn decode_image(data: &[u8], format: &str) -> Result<DynamicImage, image::ImageError> {
    let cursor = Cursor::new(data);
    let reader = match format.to_lowercase().as_str() {
        "png" => ImageReader::with_format(cursor, ImageFormat::Png),
        "jpeg" | "jpg" => ImageReader::with_format(cursor, ImageFormat::Jpeg),
        _ => ImageReader::new(cursor).with_guessed_format()?,
    };
    reader.decode()
}

/// Encode a DynamicImage back to bytes
fn encode_image(img: DynamicImage, format: &str) -> Image {
    let (width, height) = img.dimensions();
    let mut output = Cursor::new(Vec::new());

    let img_format = match format.to_lowercase().as_str() {
        "png" => ImageFormat::Png,
        _ => ImageFormat::Jpeg,
    };

    // Encode to the output buffer
    let _ = img.write_to(&mut output, img_format);

    Image {
        data: output.into_inner(),
        width,
        height,
        format: format.to_string(),
    }
}

/// Convert image to grayscale
fn apply_grayscale(img: DynamicImage) -> DynamicImage {
    img.grayscale()
}

/// Apply Gaussian blur with the specified sigma
fn apply_blur(img: DynamicImage, sigma: f32) -> DynamicImage {
    // Clamp sigma to reasonable bounds
    let sigma = sigma.clamp(0.1, 20.0);
    img.blur(sigma)
}

/// Apply sharpening using an unsharp mask technique
fn apply_sharpen(img: DynamicImage) -> DynamicImage {
    // Use unsharp mask: sharpen by subtracting a blurred version
    // sigma=1.0, threshold=1 gives a nice subtle sharpen effect
    img.unsharpen(1.5, 1)
}

/// Resize image to the specified dimensions using Lanczos3 filter
fn apply_resize(img: DynamicImage, width: u32, height: u32) -> DynamicImage {
    // Ensure minimum dimensions
    let width = width.max(1);
    let height = height.max(1);

    img.resize_exact(width, height, image::imageops::FilterType::Lanczos3)
}

// Export the component implementation
bindings::export!(Component with_types_in bindings);
