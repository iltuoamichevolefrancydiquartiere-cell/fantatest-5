const MAX_DATA_URL_LENGTH = 135000;

export function isSafeImageDataUrl(val: string): boolean {
  if (!val || val.length < 24 || val.length > 140000) return false;
  return (
    val.startsWith('data:image/png;base64,') ||
    val.startsWith('data:image/jpeg;base64,')
  );
}

/**
 * Resize and compress a user-selected PNG or JPG file so it stays sharp
 * on Retina displays while fitting safely inside Firestore's compact limit.
 */
export async function processTeamImageFile(file: File): Promise<string> {
  const allowed = ['image/png', 'image/jpeg', 'image/jpg'];
  const extOk = /\.(png|jpe?g)$/i.test(file.name);
  if (!allowed.includes(file.type.toLowerCase()) && !extOk) {
    throw new Error('Formato non supportato. Seleziona un file PNG o JPG.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Immagine troppo grande (massimo 10 MB).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Impossibile leggere il file selezionato.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('File immagine non valido o danneggiato.'));
    el.src = rawDataUrl;
  });

  const isPng = file.type.toLowerCase() === 'image/png' || /\.png$/i.test(file.name);
  const attempts: Array<{ size: number; mime: 'image/png' | 'image/jpeg'; quality?: number }> = isPng
    ? [
        { size: 192, mime: 'image/png' },
        { size: 160, mime: 'image/png' },
        { size: 128, mime: 'image/png' },
        { size: 192, mime: 'image/jpeg', quality: 0.86 },
        { size: 160, mime: 'image/jpeg', quality: 0.78 },
        { size: 128, mime: 'image/jpeg', quality: 0.72 },
      ]
    : [
        { size: 224, mime: 'image/jpeg', quality: 0.86 },
        { size: 192, mime: 'image/jpeg', quality: 0.82 },
        { size: 160, mime: 'image/jpeg', quality: 0.76 },
        { size: 128, mime: 'image/jpeg', quality: 0.7 },
      ];

  for (const step of attempts) {
    const ratio = Math.min(1, step.size / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * ratio));
    const height = Math.max(1, Math.round(img.height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Impossibile elaborare l’immagine nel browser.');

    if (step.mime === 'image/jpeg') {
      ctx.fillStyle = '#081020';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.clearRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    const out =
      step.mime === 'image/png'
        ? canvas.toDataURL('image/png')
        : canvas.toDataURL('image/jpeg', step.quality ?? 0.82);

    if (out.length <= MAX_DATA_URL_LENGTH && isSafeImageDataUrl(out)) {
      return out;
    }
  }

  throw new Error('Impossibile comprimere l’immagine a una dimensione adatta. Prova con un PNG o JPG più leggero.');
}

export interface PortraitCropOptions {
  zoom: number; // 1 .. 3
  offsetX: number; // -50 .. 50 (%) — positive moves image right
  offsetY: number; // -50 .. 50 (%) — positive moves image down
}

export interface PortraitDrawRect {
  nx: number; // normalized left in [..], 1 = container width
  ny: number; // normalized top in [..], 1 = container height
  nw: number; // normalized width (>= 1 when zoom >= 1)
  nh: number; // normalized height (>= 1 when zoom >= 1)
  maxPanX: number;
  maxPanY: number;
}

/**
 * Shared pure geometry helper used identically by both the live CSS preview
 * and the Canvas exporter so X/Y centering and zoom match pixel-for-pixel.
 */
export function computePortraitDrawRect(
  imgW: number,
  imgH: number,
  crop: PortraitCropOptions,
): PortraitDrawRect {
  const safeW = Math.max(1, imgW || 1);
  const safeH = Math.max(1, imgH || 1);
  const zoom = Math.max(1, Math.min(3, Number(crop.zoom) || 1));
  const offsetX = Math.max(-50, Math.min(50, Number(crop.offsetX) || 0));
  const offsetY = Math.max(-50, Math.min(50, Number(crop.offsetY) || 0));

  const baseScale = Math.max(1 / safeW, 1 / safeH);
  const scale = baseScale * zoom;
  const nw = safeW * scale;
  const nh = safeH * scale;

  const maxPanX = Math.max(0, (nw - 1) / 2);
  const maxPanY = Math.max(0, (nh - 1) / 2);

  // offsetX > 0 moves image right; offsetY > 0 moves image down
  const nx = (1 - nw) / 2 + (offsetX / 50) * maxPanX;
  const ny = (1 - nh) / 2 + (offsetY / 50) * maxPanY;

  return { nx, ny, nw, nh, maxPanX, maxPanY };
}

/**
 * Load a user-selected PNG, JPG, or WebP file into a data URL plus its
 * natural dimensions for exact live interactive framing before saving.
 */
export async function loadPlayerPortraitFile(
  file: File,
): Promise<{ dataUrl: string; hasAlpha: boolean; width: number; height: number }> {
  const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
  const extOk = /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!allowed.includes(file.type.toLowerCase()) && !extOk) {
    throw new Error('Formato non supportato. Seleziona un file PNG, JPG o WebP.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Immagine troppo grande (massimo 10 MB).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Impossibile leggere il file selezionato.'));
    reader.readAsDataURL(file);
  });

  // Validate image decodability and read natural dimensions
  const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve({ width: el.naturalWidth || el.width, height: el.naturalHeight || el.height });
    el.onerror = () => reject(new Error('File immagine non valido o danneggiato.'));
    el.src = dataUrl;
  });

  const lowerType = file.type.toLowerCase();
  const hasAlpha = lowerType === 'image/png' || lowerType === 'image/webp' || /\.(png|webp)$/i.test(file.name);
  return { dataUrl, hasAlpha, width: dims.width, height: dims.height };
}

/**
 * Export a framed square portrait (preserving transparency for PNG/WebP cutouts
 * when within Firestore's compact size budget, otherwise JPEG).
 */
export async function exportCroppedPortraitDataUrl(
  sourceDataUrl: string,
  hasAlpha: boolean,
  crop: PortraitCropOptions,
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Impossibile elaborare l’immagine selezionata.'));
    el.src = sourceDataUrl;
  });

  const rect = computePortraitDrawRect(img.naturalWidth || img.width, img.naturalHeight || img.height, crop);

  const attempts: Array<{ size: number; mime: 'image/png' | 'image/jpeg'; quality?: number }> = hasAlpha
    ? [
        { size: 224, mime: 'image/png' },
        { size: 192, mime: 'image/png' },
        { size: 160, mime: 'image/png' },
        { size: 240, mime: 'image/jpeg', quality: 0.86 },
        { size: 208, mime: 'image/jpeg', quality: 0.82 },
        { size: 176, mime: 'image/jpeg', quality: 0.78 },
      ]
    : [
        { size: 256, mime: 'image/jpeg', quality: 0.88 },
        { size: 224, mime: 'image/jpeg', quality: 0.84 },
        { size: 192, mime: 'image/jpeg', quality: 0.8 },
        { size: 160, mime: 'image/jpeg', quality: 0.75 },
      ];

  for (const step of attempts) {
    const target = step.size;
    const canvas = document.createElement('canvas');
    canvas.width = target;
    canvas.height = target;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Impossibile elaborare il ritaglio nel browser.');

    if (step.mime === 'image/jpeg') {
      ctx.fillStyle = '#071226';
      ctx.fillRect(0, 0, target, target);
    } else {
      ctx.clearRect(0, 0, target, target);
    }

    ctx.drawImage(
      img,
      rect.nx * target,
      rect.ny * target,
      rect.nw * target,
      rect.nh * target,
    );

    const out =
      step.mime === 'image/png'
        ? canvas.toDataURL('image/png')
        : canvas.toDataURL('image/jpeg', step.quality ?? 0.84);

    if (out.length <= MAX_DATA_URL_LENGTH && isSafeImageDataUrl(out)) {
      return out;
    }
  }

  throw new Error('Impossibile comprimere il volto a una dimensione adatta. Prova con un’immagine più leggera.');
}

