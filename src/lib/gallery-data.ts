import { flattenGalleryAlbums, type GalleryAlbumInput, type GalleryPhoto } from './gallery';

const EXTERNAL_API_URL = process.env.NEXT_PUBLIC_GCONF_API_URL || 'http://localhost:3000/api';
const API_KEY = process.env.GCONF_SITE_KEY || process.env.GCONF_API_KEY || process.env.NEXT_PUBLIC_GCONF_API_KEY || '';

/** Published site galleries, in album order. A failed read renders as an empty gallery. */
export async function loadGalleryPhotos(): Promise<GalleryPhoto[]> {
  if (!API_KEY) return [];
  try {
    const response = await fetch(`${EXTERNAL_API_URL}/site/galleries`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${API_KEY}`,
      },
      cache: 'no-store',
    });
    if (!response.ok) {
      console.error(`[gallery] API ${response.status} for /site/galleries`);
      return [];
    }
    const json = await response.json() as { data?: GalleryAlbumInput[] } | GalleryAlbumInput[];
    const albums = Array.isArray(json) ? json : json.data;
    return flattenGalleryAlbums(Array.isArray(albums) ? albums : []);
  } catch (err) {
    console.error('[gallery] fetch failed:', err instanceof Error ? err.message : err);
    return [];
  }
}
