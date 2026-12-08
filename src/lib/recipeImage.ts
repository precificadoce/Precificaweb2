/**
 * Valida e normaliza o campo `photoPath` de uma receita vinda do Firestore.
 * Aceita data URIs raster (`data:image/...`, exceto SVG) e URLs `http://` ou `https://`.
 * Caminhos locais exclusivos do Android (`/data/...`, `file://`, `content://`) retornam `null`.
 */
export function getSafeRecipePhotoSrc(photoPath?: string | null): string | null {
  if (typeof photoPath !== 'string') return null;
  const trimmed = photoPath.trim();
  if (!trimmed) return null;

  if (/^data:image\//i.test(trimmed)) {
    // Bloqueia SVG inline por segurança, aceitando PNG, JPEG, WEBP, GIF, HEIC, etc.
    if (/^data:image\/svg/i.test(trimmed)) return null;
    return trimmed;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return trimmed;
      }
    } catch {
      return null;
    }
  }

  return null;
}
