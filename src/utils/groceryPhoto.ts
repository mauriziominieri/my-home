const MAX_DATA_URL_CHARS = 11_500;

function readImageDimensionsAndSource(
  file: File
): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file).then((bitmap) => ({
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    }));
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Impossibile leggere il file immagine.'));
    };
    img.src = objectUrl;
  });
}

function encodeScaledCanvas(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  maxSide: number,
  mime: 'image/webp' | 'image/jpeg',
  quality: number
): string {
  const safeW = Math.max(1, srcW);
  const safeH = Math.max(1, srcH);
  const scale = Math.min(1, maxSide / Math.max(safeW, safeH));
  const targetW = Math.max(1, Math.round(safeW * scale));
  const targetH = Math.max(1, Math.round(safeH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Contesto grafico non disponibile.');
  }

  if (mime === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, safeW, safeH, 0, 0, targetW, targetH);

  return canvas.toDataURL(mime, quality);
}

/**
 * Compresses any picked/captured image preserving its aspect ratio so it stays crisp
 * when viewed large while fitting inside Firestore's `manualExtractText` limit (12,000 chars).
 */
export async function compressGroceryPhotoToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Seleziona un file immagine valido.');
  }

  const { source, width, height, cleanup } = await readImageDimensionsAndSource(file);
  try {
    const maxSides = [440, 360, 300, 240, 180];
    const qualities = [0.72, 0.62, 0.52, 0.42];

    for (const maxSide of maxSides) {
      for (const quality of qualities) {
        const webpUrl = encodeScaledCanvas(source, width, height, maxSide, 'image/webp', quality);
        if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= MAX_DATA_URL_CHARS) {
          return webpUrl;
        }
        const jpegUrl = encodeScaledCanvas(source, width, height, maxSide, 'image/jpeg', quality);
        if (jpegUrl.startsWith('data:image/jpeg') && jpegUrl.length <= MAX_DATA_URL_CHARS) {
          return jpegUrl;
        }
      }
    }

    const fallback = encodeScaledCanvas(source, width, height, 140, 'image/jpeg', 0.35);
    if (fallback.length <= MAX_DATA_URL_CHARS) {
      return fallback;
    }
    throw new Error('Immagine troppo pesante anche dopo la compressione.');
  } finally {
    cleanup();
  }
}
