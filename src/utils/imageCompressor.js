/**
 * Client-side auto-compression utility for mobile camera photos
 * Clamps max dimensions to 800x800px, preserves aspect ratio,
 * and encodes to JPEG quality 0.7 (target size < 120KB).
 */

export async function compressImage(input, maxDimension = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const isDataUrl = typeof input === 'string' && input.startsWith('data:image/');
    if (!isDataUrl && (!input || !input.type?.startsWith('image/'))) {
      return reject(new Error('Selected file is not an image'));
    }

    const processImageSrc = (srcUrl, originalBytes) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to load image element'));

      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Calculate aspect-ratio downscaling
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return reject(new Error('Canvas 2D context unavailable'));
        }

        // Fill background with white in case of transparency
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);

        // Smooth image scaling
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        // Export to JPEG with quality 0.7
        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);

        // Calculate resulting size in KB from base64
        const head = 'data:image/jpeg;base64,';
        const base64Length = compressedDataUrl.length - head.length;
        const compressedSizeBytes = Math.round((base64Length * 3) / 4);
        const compressedSizeKB = Math.round(compressedSizeBytes / 1024);
        const safeOriginalBytes = Math.max(originalBytes || compressedSizeBytes, 1);
        const originalSizeKB = Math.round(safeOriginalBytes / 1024);

        resolve({
          dataUrl: compressedDataUrl,
          width,
          height,
          originalSizeKB,
          compressedSizeKB,
          savingsPercent: Math.max(0, Math.round(((safeOriginalBytes - compressedSizeBytes) / safeOriginalBytes) * 100))
        });
      };

      img.src = srcUrl;
    };

    if (isDataUrl) {
      const commaIdx = input.indexOf(',');
      const approxBytes = commaIdx > -1 ? Math.round(((input.length - commaIdx - 1) * 3) / 4) : input.length;
      processImageSrc(input, approxBytes);
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = (e) => processImageSrc(e.target.result, input.size);
    reader.readAsDataURL(input);
  });
}

export function formatFileSize(kb) {
  if (kb < 1024) return `${kb} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
