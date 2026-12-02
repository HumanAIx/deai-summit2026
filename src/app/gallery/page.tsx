import { GalleryClient } from '@/components/GalleryClient';
import { siteConfig } from '@/config/site';
import type { CMSBlock } from '@/lib/api-types';
import { loadGalleryPhotos } from '@/lib/gallery-data';
import { flattenGalleryAlbums, type GalleryAlbumInput, type GalleryPhoto } from '@/lib/gallery';
import {
  mapNavigationData,
  prefetchCMSPage,
  prefetchNavigation,
  prefetchSocials,
} from '@/lib/prefetch';
import { generatePageMetadata, SEO_DEFAULTS } from '@/lib/seo-defaults';
import type { Metadata } from 'next';

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://deaisummit.org';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const cmsPage = await prefetchCMSPage('gallery');
  return generatePageMetadata(cmsPage?.seo || null, 'gallery', BASE_URL, {
    title: `Gallery - ${SEO_DEFAULTS.siteName}`,
    description: 'Photographs from DeAI Summit — the rooms, the stage, and the conversations.',
  });
}

function publishedBlocks(blocks: CMSBlock[] | Record<string, CMSBlock> | undefined): CMSBlock[] {
  if (!blocks) return [];
  const list = Array.isArray(blocks) ? blocks : Object.values(blocks);
  return list.filter((block) => block && block.published !== false);
}

function albumsOnBlocks(blocks: CMSBlock[]): GalleryAlbumInput[] {
  const albums: GalleryAlbumInput[] = [];
  for (const block of blocks) {
    const gallery = block.gallery;
    if (!gallery || typeof gallery !== 'object') continue;
    const album = gallery as GalleryAlbumInput;
    if (!Array.isArray(album.photos)) continue;
    albums.push(album);
  }
  return albums;
}

function heroFromBlocks(blocks: CMSBlock[]): { badge?: string; title?: string; subtitle?: string } {
  for (const block of blocks) {
    const title = typeof block.title === 'string' ? block.title.trim() : '';
    if (!title) continue;
    const badge = typeof block.subtitle === 'string' ? block.subtitle.trim() : '';
    const description = typeof block.description === 'string' ? block.description.trim() : '';
    const content = typeof block.content === 'string' ? block.content.trim() : '';
    return {
      badge: badge || undefined,
      title,
      subtitle: description || content || undefined,
    };
  }
  return {};
}

function mergePhotos(sitePhotos: GalleryPhoto[], cmsPhotos: GalleryPhoto[]): GalleryPhoto[] {
  const seen = new Set<string>();
  const photos: GalleryPhoto[] = [];
  for (const photo of [...sitePhotos, ...cmsPhotos]) {
    if (seen.has(photo.id)) continue;
    seen.add(photo.id);
    photos.push(photo);
  }
  return photos;
}

export default async function GalleryPage() {
  const [cmsPage, sitePhotos, apiNav, socials] = await Promise.all([
    prefetchCMSPage('gallery'),
    loadGalleryPhotos(),
    prefetchNavigation(),
    prefetchSocials(),
  ]);

  const blocks = publishedBlocks(cmsPage?.content?.blocks);
  const photos = mergePhotos(sitePhotos, flattenGalleryAlbums(albumsOnBlocks(blocks)));
  const hero = heroFromBlocks(blocks);

  return (
    <GalleryClient
      photos={photos}
      heroBadge={hero.badge}
      heroTitle={hero.title}
      heroSubtitle={hero.subtitle}
      navigationData={apiNav ? mapNavigationData(apiNav) : siteConfig.navigation}
      navigationAPIData={apiNav || undefined}
      socials={socials}
    />
  );
}
