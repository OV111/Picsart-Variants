import { Skeleton } from '@/components/ui/skeleton';

const CHIP_WIDTHS = ['w-10', 'w-16', 'w-12', 'w-16', 'w-14', 'w-20', 'w-20'];
// Mixed heights so the placeholder reads as the masonry grid it stands in for.
const CARD_ASPECTS = ['3/4', '16/9', '1/1', '9/16', '4/3', '3/4', '16/9', '1/1', '4/5'];

const BoardSkeleton = () => {
  return (
    <div role="status" aria-busy="true" aria-label="Loading">
      <div className="mb-5 flex h-9 gap-1">
        <Skeleton className="h-9 w-28 rounded-[10px] bg-white/[0.06]" />
        <Skeleton className="h-9 w-40 rounded-[10px] bg-white/[0.04]" />
      </div>

      <div className="mb-2.5 flex min-h-12 flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          {CHIP_WIDTHS.map((width, index) => (
            <Skeleton key={index} className={`h-8 ${width} rounded-[10px] bg-white/[0.05]`} />
          ))}
        </div>
        <div className="flex gap-1">
          <Skeleton className="h-8 w-24 rounded-[10px] bg-white/[0.05]" />
          <Skeleton className="h-8 w-20 rounded-[10px] bg-white/[0.05]" />
        </div>
      </div>

      <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
        {CARD_ASPECTS.map((aspect, index) => (
          <Skeleton
            key={index}
            style={{ aspectRatio: aspect, animationDelay: `${(index % 3) * 150}ms` }}
            className="mb-4 block w-full break-inside-avoid rounded-[20px] border border-white/[0.06] bg-white/[0.04]"
          />
        ))}
      </div>
    </div>
  );
};

export default BoardSkeleton;
