/** A photo ready for the public gallery. Album order is preserved; duplicates drop out. */
export interface GalleryPhoto {
  id: string;
  url: string;
  filename?: string | null;
  altText?: string | null;
  ariaLabel?: string | null;
  mediaType?: string | null;
  decorative?: boolean;
  captionsUrl?: string | null;
  createdAt?: string | null;
  album?: string | null;
}

export interface GalleryAlbumPhotoInput {
  id?: string | null;
  url?: string | null;
  filename?: string | null;
  alt_text?: string | null;
  aria_label?: string | null;
  media_type?: string | null;
  is_decorative?: boolean | null;
  captions_url?: string | null;
  created_at?: string | null;
}

export interface GalleryAlbumInput {
  name?: string | null;
  display_order?: number | null;
  photos?: GalleryAlbumPhotoInput[] | null;
}

export const GALLERY_PAGE_SIZE = 24;

export function isGalleryVideo(photo: GalleryPhoto): boolean {
  return (photo.mediaType ?? '').toLowerCase().startsWith('video/');
}

/** Visible caption. Decorative photos stay unnamed. */
export function galleryPhotoLabel(photo: GalleryPhoto): string {
  if (photo.decorative) return '';
  const alt = photo.altText?.trim();
  if (alt) return alt;
  const aria = photo.ariaLabel?.trim();
  if (aria) return aria;
  const filename = photo.filename?.trim();
  if (filename) return filename;
  return 'Gallery photo';
}

export function galleryPhotoYear(photo: GalleryPhoto, now = new Date()): number {
  if (photo.createdAt) {
    const year = new Date(photo.createdAt).getFullYear();
    if (Number.isFinite(year) && year > 0) return year;
  }
  return now.getFullYear();
}

/** Every fifth tile is the large one, once a year has more than a single row. */
export function isFeaturedGalleryTile(index: number, count: number): boolean {
  return index % 5 === 0 && count > 3;
}

export function flattenGalleryAlbums(albums: GalleryAlbumInput[]): GalleryPhoto[] {
  const ordered = [...albums].sort(
    (a, b) => (a.display_order ?? 0) - (b.display_order ?? 0),
  );
  const seen = new Set<string>();
  const photos: GalleryPhoto[] = [];

  for (const album of ordered) {
    for (const photo of album.photos ?? []) {
      const id = photo?.id?.trim();
      const url = photo?.url?.trim();
      if (!id || !url || seen.has(id)) continue;
      seen.add(id);
      photos.push({
        id,
        url,
        filename: photo.filename ?? null,
        altText: photo.alt_text ?? null,
        ariaLabel: photo.aria_label ?? null,
        mediaType: photo.media_type ?? null,
        decorative: photo.is_decorative === true,
        captionsUrl: photo.captions_url ?? null,
        createdAt: photo.created_at ?? null,
        album: album.name?.trim() || null,
      });
    }
  }

  return photos;
}

export function groupGalleryPhotosByYear(
  photos: GalleryPhoto[],
): { year: number; photos: GalleryPhoto[] }[] {
  const groups = new Map<number, GalleryPhoto[]>();
  for (const photo of photos) {
    const year = galleryPhotoYear(photo);
    const list = groups.get(year) ?? [];
    list.push(photo);
    groups.set(year, list);
  }
  return [...groups.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, yearPhotos]) => ({ year, photos: yearPhotos }));
}
