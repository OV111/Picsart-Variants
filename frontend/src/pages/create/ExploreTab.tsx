import { type FeaturedCase } from '@/lib/featured';
import { FeaturedCases } from './FeaturedCases';

interface ExploreTabProps {
  onUseFeatured: (featured: FeaturedCase) => void;
}

export function ExploreTab({ onUseFeatured }: ExploreTabProps) {
  return <FeaturedCases onUse={onUseFeatured} />;
}
