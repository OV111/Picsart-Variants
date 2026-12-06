import { PresetCard } from '@/components/presets';
import useComposer from '@/hooks/useComposer';
import { navigate } from '@/hooks/useRoute';
import { templates } from '@/lib/templates';
import PageHeader, { PageBody } from '@/pages/PageHeader';
import type { Template } from '@/lib/types';

const ExplorePage = () => {
  const { applyTemplate } = useComposer();

  const use = (template: Template) => {
    applyTemplate(template);
    navigate('create');
  };

  return (
    <PageBody>
      <PageHeader
        title="Explore"
        description="Start from an idea. Pick one and it lands in your prompt."
      />
      <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
        {templates.map((template) => (
          <PresetCard key={template.id} template={template} onUse={use} />
        ))}
      </div>
    </PageBody>
  );
};

export default ExplorePage;
