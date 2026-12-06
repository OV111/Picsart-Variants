import { useState, type ReactNode } from 'react';
import { ACTIVE_PILL_STYLE } from '@/components/composer/modes';
import { History, Lightning, MotionTransfer, ObjectSwap } from '@/components/icons';
import { featuredCases } from '@/lib/featured';
import { getModel, MODE_LABELS } from '@/lib/options';
import { cn } from 'cn';
import type { FeaturedCase, FeaturedSort } from '@/lib/types';

const MIN_CASES_FOR_FILTERS = 6;

const ALL = 'All';

interface FeaturedCasesProps {
  onUse: (featured: FeaturedCase) => void;
}

const FeaturedCases = ({ onUse }: FeaturedCasesProps) => {
  const [category, setCategory] = useState(ALL);
  const [sort, setSort] = useState<FeaturedSort>('trending');
  const showFilters = featuredCases.length >= MIN_CASES_FOR_FILTERS;

  const categories = [ALL, ...new Set(featuredCases.map((featured) => featured.category))];
  const visible = featuredCases.filter((featured) => category === ALL || featured.category === category);
  const sorted =
    sort === 'latest' ? [...visible].sort((a, b) => b.addedAt.localeCompare(a.addedAt)) : visible;

  return (
    <section>
      {showFilters && (
        <div className="mb-2.5 flex min-h-12 flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Category">
            {categories.map((name) => (
              <Chip key={name} active={category === name} onClick={() => setCategory(name)}>
                {name}
              </Chip>
            ))}
          </div>
          <div className="flex gap-1" role="group" aria-label="Sort">
            <Chip active={sort === 'trending'} onClick={() => setSort('trending')}>
              <Lightning className="size-3.5" />
              Trending
            </Chip>
            <Chip active={sort === 'latest'} onClick={() => setSort('latest')}>
              <History className="size-3.5" />
              Latest
            </Chip>
          </div>
        </div>
      )}

      <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
        {sorted.map((featured) => (
          <FeaturedCard key={featured.id} featured={featured} onUse={onUse} />
        ))}
      </div>
    </section>
  );
};

const FeaturedCard = ({ featured, onUse }: { featured: FeaturedCase; onUse: FeaturedCasesProps['onUse'] }) => {
  const ModeIcon = featured.mode === 'motion' ? MotionTransfer : ObjectSwap;
  const model = getModel(featured.model);
  const [ready, setReady] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onUse(featured)}
      title={featured.prompt}
      style={{ aspectRatio: featured.aspect }}
      className="group relative mb-4 block w-full break-inside-avoid overflow-hidden rounded-[20px] border border-white/[0.08] bg-black text-left transition-colors duration-150 hover:border-white/30 focus-visible:border-white/40 focus-visible:outline-none"
    >
      <video
        src={featured.videoUrl}
        poster={featured.posterUrl}
        muted
        loop
        autoPlay
        playsInline
        preload="metadata"
        onLoadedData={() => setReady(true)}
        onError={() => setReady(true)}
        className={cn('h-full w-full object-cover transition-opacity duration-300', ready ? 'opacity-100' : 'opacity-0')}
      />
      {!ready && <span aria-hidden className="absolute inset-0 animate-pulse bg-white/[0.06]" />}
      <span
        title={MODE_LABELS[featured.mode]}
        className="absolute top-3 left-3 grid size-7 place-items-center rounded-full bg-black/60 text-white"
      >
        <ModeIcon className="size-4" aria-label={MODE_LABELS[featured.mode]} />
      </span>
      {/* Logo only; the name slides out on hover or keyboard focus. Kept in the DOM for screen readers. */}
      <span className="absolute top-3 right-3 flex h-7 items-center rounded-full bg-black/60 px-[7px] text-xs font-semibold text-white">
        <img src={model.logo} alt="" className="size-3.5 shrink-0" />
        <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-[max-width,opacity,margin] duration-200 ease-out group-hover:ml-1.5 group-hover:max-w-40 group-hover:opacity-100 group-focus-visible:ml-1.5 group-focus-visible:max-w-40 group-focus-visible:opacity-100">
          {model.label}
        </span>
      </span>
      <span className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-10">
        <span className="line-clamp-2 text-sm font-semibold text-white">{featured.title}</span>
        <span className="hidden rounded-full bg-white py-2 text-center text-xs font-semibold text-black group-hover:block group-focus-visible:block">
          Recreate
        </span>
      </span>
    </button>
  );
};

const Chip = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) => {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        // Always bordered, so selecting a chip doesn't shift the row.
        'flex h-8 items-center gap-1.5 rounded-[10px] border border-transparent px-3 text-sm font-medium transition-colors',
        active ? 'text-white' : 'text-muted-foreground hover:text-white',
      )}
      style={active ? ACTIVE_PILL_STYLE : undefined}
    >
      {children}
    </button>
  );
};

export default FeaturedCases;
