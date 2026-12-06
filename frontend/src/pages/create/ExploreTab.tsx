import FeaturedCases from './FeaturedCases';
import type { FeaturedCase } from '@/lib/types';

interface ExploreTabProps {
  onUseFeatured: (featured: FeaturedCase) => void;
}

const ExploreTab = ({ onUseFeatured }: ExploreTabProps) => {
  return <FeaturedCases onUse={onUseFeatured} />;
};

export default ExploreTab;
