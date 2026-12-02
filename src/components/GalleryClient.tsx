'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { AnimatedCounter } from '@/components/AnimatedCounter';
import { AnimatedGrid } from '@/components/AnimatedGrid';
import { DetailPageLayout } from '@/components/DetailPageLayout';
import { DialogShell } from '@/components/tickets/ui/DialogShell';
import type { NavigationConfig } from '@/config/types';
import type { NavigationAPIData } from '@/lib/api-types';
import {
  GALLERY_PAGE_SIZE,
  galleryPhotoLabel,
  galleryPhotoYear,
  groupGalleryPhotosByYear,
  isFeaturedGalleryTile,
  isGalleryVideo,
  type GalleryPhoto,
} from '@/lib/gallery';
import { remoteImageProps } from '@/lib/remoteImage';
import { useUrlPagination } from '@/lib/useUrlPagination';

function highlightTitle(text: string): string {
  if (text.includes('**')) {
    return text.replace(/\*\*(.+?)\*\*/g, '<span class="text-brand-cyan">$1</span>');
  }
  return text.replace(/(DeAI Summit)/gi, '<span class="text-brand-cyan">$1</span>');
}

const PAGE_COLORS = ['#00B0C2', '#0E6FEB', '#050A1F'];

interface GalleryClientProps {
  photos: GalleryPhoto[];
  heroBadge?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  navigationData?: NavigationConfig;
  navigationAPIData?: NavigationAPIData;
  socials?: { key: string; label: string; url: string; icon?: string; color?: string }[];
}

export function GalleryClient({
  photos,
  heroBadge,
  heroTitle,
  heroSubtitle,
  navigationData,
  navigationAPIData,
  socials,
}: GalleryClientProps) {
  const [yearFilter, setYearFilter] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = yearFilter == null
    ? photos
    : photos.filter((photo) => galleryPhotoYear(photo) === yearFilter);
  const years = groupGalleryPhotosByYear(photos).map((group) => group.year);
  const yearTotals = new Map(
    groupGalleryPhotosByYear(filtered).map((group) => [group.year, group.photos.length]),
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / GALLERY_PAGE_SIZE));
  const { currentPage, goToPage, resetPage } = useUrlPagination(totalPages, { scrollTargetId: 'gallery-grid' });
  const startIndex = (currentPage - 1) * GALLERY_PAGE_SIZE;
  const pagePhotos = filtered.slice(startIndex, startIndex + GALLERY_PAGE_SIZE);
  const pageGroups = groupGalleryPhotosByYear(pagePhotos);
  const selectedIndex = selectedId == null ? -1 : pagePhotos.findIndex((photo) => photo.id === selectedId);
  const selected = selectedIndex >= 0 ? pagePhotos[selectedIndex] : null;

  const selectYear = (year: number | null) => {
    setYearFilter(year);
    setSelectedId(null);
    resetPage();
  };

  return (
    <DetailPageLayout navigationData={navigationData} navigationAPIData={navigationAPIData} socials={socials}>
      <section className="relative bg-[#050A1F] text-white pt-16 pb-0">
        <div className="absolute inset-0 pointer-events-none animated-grid">
          <AnimatedGrid />
        </div>
        <div className="relative z-10 max-w-[1440px] mx-auto px-6 text-center">
          <p className="text-brand-cyan text-base md:text-lg font-mono font-bold uppercase tracking-[0.18em] mb-5">
            {heroBadge || 'DeAI Summit'}
          </p>
          <h1
            className="text-4xl md:text-5xl lg:text-6xl font-display font-bold tracking-tight leading-[1.1] mb-6"
            dangerouslySetInnerHTML={{
              __html: highlightTitle(heroTitle || 'Moments from the <span class="text-brand-cyan">summit</span>'),
            }}
          />
          <p className="text-white/85 text-xl md:text-2xl font-semibold max-w-3xl mx-auto mb-12 leading-relaxed">
            {heroSubtitle || 'Photographs from the rooms, the stage, and the conversations.'}
          </p>
        </div>

        {photos.length > 0 && (
          <div className="relative z-10 max-w-[1440px] mx-auto px-6 pt-4 pb-12">
            <div className="flex items-center justify-center gap-16 md:gap-28 mb-16">
              <Stat value={String(photos.length)} label={photos.length === 1 ? 'Photo' : 'Photos'} tone="cyan" />
              <div className="w-px h-20 bg-white/10" />
              <Stat value={String(years.length)} label={years.length === 1 ? 'Year' : 'Years'} tone="blue" delay={300} />
            </div>
            <div className="h-px bg-gradient-to-r from-transparent via-brand-cyan/40 to-transparent" />
          </div>
        )}
      </section>

      <section id="gallery-grid" className="bg-[#F0F0EF] py-16">
        <div className="max-w-[1440px] mx-auto px-6">
          {photos.length === 0 ? (
            <EmptyGallery />
          ) : (
            <>
              {years.length > 1 && (
                <div className="flex flex-wrap items-center justify-center gap-2 mb-12">
                  <YearChip active={yearFilter == null} onClick={() => selectYear(null)}>All years</YearChip>
                  {years.map((year) => (
                    <YearChip key={year} active={yearFilter === year} onClick={() => selectYear(year)}>
                      {year}
                    </YearChip>
                  ))}
                </div>
              )}

              {filtered.length > GALLERY_PAGE_SIZE && (
                <p className="text-gray-500 text-sm text-center mb-8 font-mono">
                  Showing {startIndex + 1}–{Math.min(startIndex + GALLERY_PAGE_SIZE, filtered.length)} of {filtered.length} photos
                </p>
              )}

              {pageGroups.map((group) => (
                <YearSection
                  key={group.year}
                  year={group.year}
                  photos={group.photos}
                  total={yearTotals.get(group.year) ?? group.photos.length}
                  onOpen={setSelectedId}
                />
              ))}

              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPage={goToPage}
              />
            </>
          )}
        </div>
      </section>

      {selected && (
        <Lightbox
          photo={selected}
          index={selectedIndex}
          total={pagePhotos.length}
          onClose={() => setSelectedId(null)}
          onPrev={() => {
            const next = selectedIndex <= 0 ? pagePhotos.length - 1 : selectedIndex - 1;
            setSelectedId(pagePhotos[next]?.id ?? null);
          }}
          onNext={() => {
            const next = selectedIndex >= pagePhotos.length - 1 ? 0 : selectedIndex + 1;
            setSelectedId(pagePhotos[next]?.id ?? null);
          }}
        />
      )}
    </DetailPageLayout>
  );
}

function Stat({ value, label, tone, delay = 0 }: { value: string; label: string; tone: 'cyan' | 'blue'; delay?: number }) {
  const color = tone === 'cyan' ? 'text-brand-cyan' : 'text-brand-blue';
  const bar = tone === 'cyan' ? 'bg-brand-cyan' : 'bg-brand-blue';
  return (
    <div className="text-center relative">
      <div className={`absolute inset-0 blur-3xl opacity-15 rounded-full scale-150 ${bar}`} />
      <p className={`${color} text-6xl md:text-7xl font-display font-bold mb-3 relative`}>
        <AnimatedCounter value={value} duration={2200} delay={delay} />
      </p>
      <div className={`w-12 h-[3px] mx-auto mb-3 rounded-full ${bar}`} />
      <p className="text-white/50 text-sm font-mono uppercase tracking-widest">{label}</p>
    </div>
  );
}

function YearChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[44px] px-5 rounded-full text-sm font-bold tracking-wide transition-colors ${
        active
          ? 'bg-[#050A1F] text-white'
          : 'bg-white text-[#050A1F] border border-black/10 hover:border-brand-cyan'
      }`}
      aria-pressed={active}
    >
      {children}
    </button>
  );
}

function YearSection({
  year,
  photos,
  total,
  onOpen,
}: {
  year: number;
  photos: GalleryPhoto[];
  total: number;
  onOpen: (id: string) => void;
}) {
  return (
    <div className="mb-16">
      <div className="flex items-end gap-4 mb-8">
        <h2 className="font-display text-4xl md:text-5xl font-bold text-[#050A1F] leading-none">{year}</h2>
        <div className="flex-1 h-px mb-2 bg-gradient-to-r from-brand-cyan to-transparent" />
        <p className="mb-1 text-xs font-mono uppercase tracking-widest text-slate-500">
          {total} {total === 1 ? 'photo' : 'photos'}
        </p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4 auto-rows-[9rem] md:auto-rows-[11rem] lg:auto-rows-[13rem]">
        {photos.map((photo, index) => (
          <PhotoTile
            key={photo.id}
            photo={photo}
            featured={isFeaturedGalleryTile(index, photos.length)}
            onOpen={() => onOpen(photo.id)}
          />
        ))}
      </div>
    </div>
  );
}

function PhotoTile({ photo, featured, onOpen }: { photo: GalleryPhoto; featured: boolean; onOpen: () => void }) {
  const label = galleryPhotoLabel(photo);
  const video = isGalleryVideo(photo);
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`group relative h-full overflow-hidden rounded-2xl bg-[#050A1F] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-[#F0F0EF] ${
        featured ? 'md:col-span-2 md:row-span-2' : ''
      }`}
      aria-label={label ? `Open photo: ${label}` : 'Open photo'}
    >
      {video ? (
        <video
          muted
          playsInline
          preload="metadata"
          src={photo.url}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <Image
          src={photo.url}
          alt={photo.decorative ? '' : label}
          fill
          sizes={featured ? '(max-width: 768px) 50vw, 50vw' : '(max-width: 768px) 50vw, 25vw'}
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          {...remoteImageProps(photo.url)}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-[#050A1F]/80 via-[#050A1F]/0 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100" />
      {video && (
        <span className="absolute left-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#050A1F]/70 text-white">
          <PlayIcon />
        </span>
      )}
      {label && (
        <span className="absolute inset-x-0 bottom-0 p-4 text-sm font-medium text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 line-clamp-2">
          {label}
        </span>
      )}
    </button>
  );
}

function Lightbox({
  photo,
  index,
  total,
  onClose,
  onPrev,
  onNext,
}: {
  photo: GalleryPhoto;
  index: number;
  total: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [loaded, setLoaded] = useState(false);
  const label = galleryPhotoLabel(photo);
  const video = isGalleryVideo(photo);

  useEffect(() => {
    setLoaded(false);
  }, [photo.id]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onPrev();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        onNext();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onPrev, onNext]);

  return (
    <DialogShell
      label={label || 'Gallery photo'}
      onClose={onClose}
      initialFocusRef={closeRef}
      panelFillsBackdrop
      backdropClassName="fixed inset-0 z-[60] bg-[#050A1F]/92 backdrop-blur-md"
      className="fixed inset-0 flex items-center justify-center"
    >
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
        aria-label="Close"
      >
        <CloseIcon />
      </button>
      {total > 1 && (
        <>
          <button
            type="button"
            onClick={onPrev}
            className="absolute left-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:left-6 sm:h-12 sm:w-12"
            aria-label="Previous photo"
          >
            <Chevron direction="left" />
          </button>
          <button
            type="button"
            onClick={onNext}
            className="absolute right-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:right-6 sm:h-12 sm:w-12"
            aria-label="Next photo"
          >
            <Chevron direction="right" />
          </button>
        </>
      )}
      <div className="flex max-h-[88vh] max-w-[92vw] flex-col items-center px-14">
        {video ? (
          <video
            key={photo.id}
            controls
            playsInline
            autoPlay
            src={photo.url}
            className="max-h-[78vh] max-w-full rounded-xl"
          >
            {photo.captionsUrl ? <track kind="captions" src={photo.captionsUrl} srcLang="en" default /> : null}
          </video>
        ) : (
          <Image
            key={photo.id}
            src={photo.url}
            alt={photo.decorative ? '' : label}
            width={1600}
            height={1066}
            priority
            className={`max-h-[78vh] w-auto max-w-full rounded-xl object-contain transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
            onLoad={() => setLoaded(true)}
            {...remoteImageProps(photo.url)}
          />
        )}
        <p className="mt-4 text-center text-sm text-white/70">
          {label ? <span className="block mb-1 text-white/90">{label}</span> : null}
          <span className="font-mono tracking-widest">{index + 1} / {total}</span>
        </p>
      </div>
    </DialogShell>
  );
}

function Pagination({
  currentPage,
  totalPages,
  onPage,
}: {
  currentPage: number;
  totalPages: number;
  onPage: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  const pages = pageNumbers(currentPage, totalPages);
  return (
    <div className="mt-4 flex items-center justify-center gap-2">
      <PageArrow label="Previous page" disabled={currentPage === 1} onClick={() => onPage(currentPage - 1)} direction="left" />
      {pages.map((page, index) => (
        typeof page === 'number' ? (
          <PageNumber
            key={page}
            page={page}
            current={currentPage === page}
            color={PAGE_COLORS[index % PAGE_COLORS.length] ?? PAGE_COLORS[0]}
            onClick={() => onPage(page)}
          />
        ) : (
          <span key={`gap-${index}`} className="px-2 text-gray-400">{page}</span>
        )
      ))}
      <PageArrow label="Next page" disabled={currentPage === totalPages} onClick={() => onPage(currentPage + 1)} direction="right" />
    </div>
  );
}

function pageNumbers(current: number, total: number): (number | string)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | string)[] = [1];
  if (current > 3) pages.push('…');
  for (let page = Math.max(2, current - 1); page <= Math.min(total - 1, current + 1); page += 1) {
    pages.push(page);
  }
  if (current < total - 2) pages.push('…');
  pages.push(total);
  return pages;
}

function PageNumber({ page, current, color, onClick }: { page: number; current: boolean; color: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-10 w-10 rounded-lg border text-sm font-bold transition-colors ${
        current ? 'border-transparent text-white' : 'border-gray-400 text-gray-700 hover:text-white'
      }`}
      style={current ? { backgroundColor: color, borderColor: color } : undefined}
      aria-current={current ? 'page' : undefined}
      onMouseEnter={(event) => {
        if (current) return;
        event.currentTarget.style.backgroundColor = color;
        event.currentTarget.style.borderColor = color;
        event.currentTarget.style.color = 'white';
      }}
      onMouseLeave={(event) => {
        if (current) return;
        event.currentTarget.style.backgroundColor = '';
        event.currentTarget.style.borderColor = '';
        event.currentTarget.style.color = '';
      }}
    >
      {page}
    </button>
  );
}

function PageArrow({
  label,
  disabled,
  onClick,
  direction,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  direction: 'left' | 'right';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`rounded-lg border px-4 py-2 transition-colors ${
        disabled
          ? 'cursor-not-allowed border-gray-300 text-gray-300'
          : 'border-gray-400 text-gray-700 hover:border-[#050A1F] hover:bg-[#050A1F] hover:text-white'
      }`}
    >
      <Chevron direction={direction} />
    </button>
  );
}

function EmptyGallery() {
  return (
    <div className="mx-auto max-w-xl rounded-3xl border border-black/5 bg-white px-8 py-16 text-center">
      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#050A1F] text-brand-cyan">
        <CameraIcon />
      </div>
      <h2 className="font-display text-2xl font-bold text-[#050A1F]">The gallery opens after the summit</h2>
      <p className="mt-3 text-slate-600 leading-relaxed">
        Photographs from the rooms, the stage, and the conversations will be published here.
      </p>
    </div>
  );
}

function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={direction === 'left' ? 'M15 19l-7-7 7-7' : 'M9 5l7 7-7 7'} />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}
