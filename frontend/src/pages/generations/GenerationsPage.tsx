import { CompareViewer } from '@/components/compare';
import { Grid, Sparkle } from '@/components/icons';
import { GenerationCard } from '@/components/results';
import { Button } from '@/components/ui/button';
import useCompareViewer from '@/hooks/useCompareViewer';
import useComposer from '@/hooks/useComposer';
import { navigate } from '@/hooks/useRoute';
import PageHeader, { PageBody } from '@/pages/PageHeader';

const GenerationsPage = () => {
  const { generations, moreLikeThis } = useComposer();
  const viewer = useCompareViewer(generations);

  return (
    <PageBody>
      <PageHeader
        title="All generations"
        description="Every run in this session, newest first."
      />

      {generations.length === 0 ? (
        <div className="flex flex-col items-center rounded-card border border-dashed border-border py-16 text-center">
          <Grid className="size-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">Nothing generated yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Your runs and their variations will collect here.
          </p>
          <Button size="sm" className="mt-4" onClick={() => navigate('create')}>
            <Sparkle />
            Start creating
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {generations.map((generation) => (
            <GenerationCard key={generation.id} generation={generation} onOpen={viewer.show} />
          ))}
        </div>
      )}
      <CompareViewer
        generation={viewer.generation}
        initialIndex={viewer.index}
        onClose={viewer.close}
        onMoreLikeThis={moreLikeThis}
      />
    </PageBody>
  );
};

export default GenerationsPage;
