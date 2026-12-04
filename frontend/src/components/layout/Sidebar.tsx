import type * as React from 'react';
import { useState } from 'react';
import { type AppIcon, ChevronDown, Crown, Folder, PanelLeft, Plus, Search } from '@/components/icons';
import { toast } from 'sonner';
import { useCredits } from '@/hooks/useCredits';
import { navigate, useRoute } from '@/hooks/useRoute';
import { cn } from 'cn';
import { NAV_ITEMS } from './navigation';
import { UserMenu } from './UserMenu';
import { useSidebarResize } from './useSidebarResize';

const boards = [{ name: 'Main' }, { name: 'Board 1' }];

/* Picsart measurements: nav rows 32px · folder rows 36px · icon buttons 28px · 8px radius. */
const rowBase =
  'flex w-full shrink-0 items-center gap-2 rounded-control px-2 py-1.5 text-sm leading-5 font-medium transition-colors duration-150';
const rowIdle = 'text-muted-foreground hover:bg-white/[0.04] hover:text-white';
const iconButton =
  'grid size-7 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-200 hover:bg-white/[0.06] hover:text-white';

export function Sidebar() {
  const sidebar = useSidebarResize();
  const { collapsed, compact } = sidebar;
  const [foldersOpen, setFoldersOpen] = useState(true);
  // The account menu shows the same credits in detail, so the card steps aside while it is open.
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const { remaining, usedPercent } = useCredits();
  const route = useRoute();

  const toggle = (
    <button
      type="button"
      aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      aria-expanded={!collapsed}
      title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      onClick={sidebar.toggle}
      className={iconButton}
    >
      <PanelLeft className="size-5" />
    </button>
  );

  return (
    <aside
      ref={sidebar.asideRef}
      style={{ width: sidebar.width }}
      className={cn(
        'relative hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar p-2 lg:flex',
        !sidebar.dragging && 'transition-[width] duration-200 ease-out',
      )}
    >
      <ResizeHandle dragging={sidebar.dragging} {...sidebar.handleProps} />

      {/* Header: name + inline collapse toggle. Collapsed: the toggle alone. */}
      <div
        className={cn(
          'mb-2 flex h-14 shrink-0 items-center overflow-hidden',
          collapsed ? 'justify-center' : 'justify-between gap-2 pl-2',
        )}
      >
        {collapsed ? (
          toggle
        ) : (
          <>
            <button
              type="button"
              onClick={() => navigate('create')}
              className="flex min-w-0 items-center gap-2 rounded-control"
            >
              <span
                className={cn(
                  'truncate font-bold tracking-tight',
                  compact ? 'text-lg' : 'text-xl',
                )}
              >
                Picsart Variants
              </span>
            </button>
            {toggle}
          </>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
        <nav aria-label="Main" className="flex flex-col gap-2">
          {NAV_ITEMS.map((item) => {
            const active = item.route === route;
            return (
              <Row
                key={item.route}
                icon={item.icon}
                label={item.label}
                collapsed={collapsed}
                active={active}
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(item.route)}
              />
            );
          })}
        </nav>

        <div className="my-3 h-px shrink-0 bg-sidebar-border" />

        {collapsed ? (
          <div className="flex flex-col gap-2">
            <Row
              icon={Plus}
              label="New file"
              collapsed
              onClick={() => toast('Boards arrive with projects')}
            />
            <Row icon={Folder} label="Folders" collapsed onClick={sidebar.expand} />
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <div className="flex h-9 shrink-0 items-center justify-between pl-2">
              <span className="text-sm font-normal text-muted-foreground">Your files</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Search files"
                  onClick={() => toast('File search arrives with projects')}
                  className={iconButton}
                >
                  <Search className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="New file"
                  onClick={() => toast('Boards arrive with projects')}
                  className="grid size-7 place-items-center rounded-control bg-white/[0.06] text-white transition-colors duration-200 hover:bg-white/[0.12]"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>

            <button
              type="button"
              aria-expanded={foldersOpen}
              onClick={() => setFoldersOpen((open) => !open)}
              className={cn(rowBase, rowIdle, 'h-9 font-normal')}
            >
              <Folder className="size-5 shrink-0" />
              <span className="flex-1 truncate text-left">Folders</span>
              <ChevronDown
                className={cn(
                  'size-4 shrink-0 transition-transform duration-200',
                  foldersOpen && 'rotate-180',
                )}
              />
            </button>

            {foldersOpen &&
              boards.map((board, index) => (
                <button
                  key={board.name}
                  type="button"
                  aria-current={index === 0 ? 'page' : undefined}
                  onClick={() => {
                    if (index > 0) toast('Only the main board exists for now');
                  }}
                  className={cn(
                    rowBase,
                    'h-9 pl-8 font-normal',
                    index === 0 ? 'bg-hover text-white' : rowIdle,
                  )}
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-md border border-pill-border">
                    <Folder className="size-3.5" />
                  </span>
                  <span className="truncate">{board.name}</span>
                </button>
              ))}
          </div>
        )}
      </div>

      {/* Footer: credits card (16px padding/radius) · lavender pill · account */}
      <div className="shrink-0 overflow-hidden">
        <div className="mb-3 h-px bg-sidebar-border" />

        {collapsed ? (
          <Row
            icon={Crown}
            label={`${remaining} credits left — upgrade for more`}
            collapsed
            className="text-lavender hover:text-lavender"
            onClick={() => toast('Upgrade arrives with billing')}
          />
        ) : (
          <>
            <div hidden={accountMenuOpen} className="rounded-card bg-card p-4">
              <p className="text-base font-semibold">Available credits</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-hover">
                <div
                  className="h-full rounded-full bg-lavender transition-[width] duration-300 ease-out"
                  style={{ width: `${usedPercent}%` }}
                />
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span>
                  <span className="font-semibold text-white">{usedPercent}%</span> of
                  credits used
                </span>
                <span className="whitespace-nowrap">
                  {remaining} {compact ? 'left' : 'credits left'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => toast('Upgrade arrives with billing')}
              className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-[20px] bg-lavender p-2.5 text-sm text-black transition-[filter] duration-150 hover:brightness-110"
            >
              <Crown className="size-4 shrink-0" />
              <span className="truncate">
                {compact ? 'Upgrade' : 'Upgrade for more credits'}
              </span>
            </button>
          </>
        )}

        <UserMenu collapsed={collapsed} onOpenChange={setAccountMenuOpen} />
      </div>
    </aside>
  );
}


interface RowProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: AppIcon;
  label: string;
  collapsed: boolean;
  active?: boolean;
}

function Row({ icon: Icon, label, collapsed, active, className, ...props }: RowProps) {
  return (
    <button
      type="button"
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      className={cn(
        rowBase,
        'h-8',
        collapsed && 'justify-center',
        active ? 'bg-hover text-white' : rowIdle,
        className,
      )}
      {...props}
    >
      <Icon className="size-5 shrink-0" />
      {!collapsed && <span className="truncate">{label}</span>}
    </button>
  );
}

function ResizeHandle({
  dragging,
  ...props
}: { dragging: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className="group/handle absolute inset-y-0 -right-[3px] z-20 flex w-[5px] cursor-resize-x justify-center outline-none"
    >
      <span
        className={cn(
          'h-full w-px transition-colors duration-150',
          dragging
            ? 'bg-lavender'
            : 'bg-transparent group-hover/handle:bg-muted-foreground/60 group-focus-visible/handle:bg-lavender',
        )}
      />
    </div>
  );
}
