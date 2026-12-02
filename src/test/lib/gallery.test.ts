import { describe, expect, it } from "vitest";
import {
  flattenGalleryAlbums,
  galleryPhotoLabel,
  galleryPhotoYear,
  groupGalleryPhotosByYear,
  isFeaturedGalleryTile,
  isGalleryVideo,
} from "../../lib/gallery";

describe("flattenGalleryAlbums", () => {
  it("keeps album order, drops photos without a url, and skips a repeated id", () => {
    const photos = flattenGalleryAlbums([
      {
        name: "Later",
        display_order: 2,
        photos: [{ id: "b", url: "https://cdn.example/b.jpg", created_at: "2024-01-01" }],
      },
      {
        name: "First",
        display_order: 1,
        photos: [
          { id: "a", url: "https://cdn.example/a.jpg", alt_text: "Stage", created_at: "2025-06-01" },
          { id: "a", url: "https://cdn.example/a-again.jpg" },
          { id: "c", url: "  " },
          { id: "d", url: "https://cdn.example/d.mp4", media_type: "video/mp4", is_decorative: true },
        ],
      },
    ]);

    expect(photos.map((photo) => photo.id)).toEqual(["a", "d", "b"]);
    expect(photos[0]).toMatchObject({ album: "First", altText: "Stage" });
    expect(photos[1]?.decorative).toBe(true);
  });
});

describe("gallery photo reading", () => {
  it("labels a photo from alt text, and leaves a decorative photo unnamed", () => {
    expect(galleryPhotoLabel({ id: "1", url: "https://x", altText: "Keynote" })).toBe("Keynote");
    expect(galleryPhotoLabel({ id: "1", url: "https://x", decorative: true, altText: "ignored" })).toBe("");
    expect(galleryPhotoLabel({ id: "1", url: "https://x", filename: "hall.jpg" })).toBe("hall.jpg");
  });

  it("reads the year from created_at and treats video media types as video", () => {
    expect(galleryPhotoYear({ id: "1", url: "https://x", createdAt: "2023-11-02T00:00:00.000Z" })).toBe(2023);
    expect(isGalleryVideo({ id: "1", url: "https://x", mediaType: "video/webm" })).toBe(true);
    expect(isGalleryVideo({ id: "1", url: "https://x", mediaType: "image/jpeg" })).toBe(false);
  });

  it("groups newest year first and features every fifth tile only when the row is long enough", () => {
    const groups = groupGalleryPhotosByYear([
      { id: "old", url: "https://x/old", createdAt: "2022-06-01T12:00:00.000Z" },
      { id: "new", url: "https://x/new", createdAt: "2026-06-01T12:00:00.000Z" },
    ]);
    expect(groups.map((group) => group.year)).toEqual([2026, 2022]);
    expect(isFeaturedGalleryTile(0, 3)).toBe(false);
    expect(isFeaturedGalleryTile(0, 4)).toBe(true);
    expect(isFeaturedGalleryTile(1, 8)).toBe(false);
    expect(isFeaturedGalleryTile(5, 8)).toBe(true);
  });
});
