import { cn } from 'cn';
import { navigate, useRoute } from '@/hooks/useRoute';
import { NAV_ITEMS } from './navigation';

export function MobileNav() {
  const route = useRoute();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex h-16 border-t border-border bg-background/95 backdrop-blur lg:hidden">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = item.route === route;

        return (
          <button
            key={item.route}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => navigate(item.route)}
            className={cn(
              'flex flex-1 flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors duration-150',
              active ? 'text-white' : 'text-muted-foreground hover:text-white',
            )}
          >
            <Icon className="size-5" />
            {item.shortLabel}
          </button>
        );
      })}
    </nav>
  );
}
