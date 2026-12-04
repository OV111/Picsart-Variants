import type { ReactNode } from 'react';
import { Popover } from '@base-ui/react/popover';
import { toast } from 'sonner';
import {
  type AppIcon,
  ChevronRight,
  Crown,
  ExternalLink,
  Globe,
  Info,
  Keyboard,
  Link,
  PlusCircle,
  Settings,
  Shield,
  SignOut,
  Sparkle,
  User,
} from '@/components/icons';
import { useCredits } from '@/hooks/useCredits';
import { cn } from 'cn';

interface UserMenuProps {
  collapsed: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Account menu: opens from the user row at the bottom of the sidebar. */
export function UserMenu({ collapsed, onOpenChange }: UserMenuProps) {
  return (
    <Popover.Root onOpenChange={onOpenChange}>
      <Popover.Trigger
        aria-label="Account menu"
        title={collapsed ? 'Account' : undefined}
        className={cn(
          'mt-2 flex h-10 w-full items-center gap-2.5 rounded-control text-left transition-colors duration-150 hover:bg-white/[0.04] data-[popup-open]:bg-white/[0.04]',
          collapsed ? 'justify-center' : 'px-2',
        )}
      >
        <Avatar className="size-7" />
        {!collapsed && (
          <span className="truncate text-sm font-normal text-muted-foreground">Guest</span>
        )}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner
          side={collapsed ? 'right' : 'top'}
          align={collapsed ? 'end' : 'start'}
          sideOffset={8}
          collisionPadding={8}
          className="z-50"
        >
          <Popover.Popup className="max-h-[var(--available-height)] w-[320px] origin-[var(--transform-origin)] overflow-y-auto rounded-card border border-border bg-background py-3 shadow-[0_16px_48px_rgba(0,0,0,0.6)] outline-none transition-[transform,opacity] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            <MenuContent />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function MenuContent() {
  const { total, used, remaining } = useCredits();
  const soon = (what: string) => () => toast(`${what} is coming soon`);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy the link');
    }
  }

  return (
    <>
      {/* Profile */}
      <div className="flex items-center gap-3 px-3">
        <Avatar className="size-12" iconClassName="size-6" />
        <div className="min-w-0 flex-1">
          <Popover.Title className="truncate text-base font-bold">Guest</Popover.Title>
          <p className="truncate text-sm font-normal text-faint">Not signed in</p>
        </div>
        <button
          type="button"
          aria-label="Open profile"
          onClick={soon('Profiles')}
          className="grid size-7 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-200 hover:bg-white/[0.06] hover:text-white"
        >
          <ExternalLink className="size-5" />
        </button>
      </div>

      {/* Credits */}
      <div className="px-2.5 pt-4">
        <button
          type="button"
          onClick={soon('Credit history')}
          className="w-full rounded-card border border-border p-3 text-left transition-colors duration-150 hover:bg-white/[0.04]"
        >
          <span className="flex items-center justify-between">
            <span className="text-sm font-bold">Available credits</span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </span>

          <span className="mt-3 flex items-center gap-4">
            <CreditRing remaining={remaining} total={total} />
            <span className="min-w-0 space-y-1">
              <span className="block text-[22px] leading-7 font-bold tabular-nums">
                {remaining}
              </span>
              <span className="flex items-center gap-1.5 text-sm font-normal text-muted-foreground">
                <Sparkle className="size-4 shrink-0 text-credit" weight="fill" />
                Used · <span className="tabular-nums">{used}</span>
              </span>
              <span className="flex items-center gap-1.5 text-sm font-normal text-muted-foreground">
                <PlusCircle className="size-4 shrink-0 text-credit" />
                Plan total · <span className="tabular-nums">{total}</span>
              </span>
            </span>
          </span>

          <span className="mt-3 block border-t border-border pt-2.5 text-xs font-normal text-muted-foreground">
            Demo credits reset when you reload
          </span>
        </button>

        <button
          type="button"
          onClick={() => toast('Upgrade arrives with billing')}
          className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-[20px] bg-lavender p-2.5 text-sm text-black transition-[filter] duration-150 hover:brightness-110"
        >
          <Crown className="size-4 shrink-0" />
          Upgrade for more credits
        </button>
      </div>

      <Divider />
      <MenuItem icon={Info} onClick={soon('The product tour')}>
        Take a tour
      </MenuItem>
      <MenuItem icon={Globe} onClick={soon('Language settings')}>
        Language
      </MenuItem>
      <MenuItem icon={Keyboard} onClick={() => toast('Ctrl/⌘ + Enter generates from the prompt')}>
        Keyboard shortcuts
      </MenuItem>

      <Divider />
      <MenuItem icon={Link} onClick={copyLink}>
        Copy link
      </MenuItem>

      <Divider />
      <MenuItem icon={Settings} onClick={soon('Account settings')}>
        Account settings
      </MenuItem>
      <MenuItem icon={Shield} onClick={soon('The privacy policy')}>
        Privacy policy
      </MenuItem>

      <Divider />
      <MenuItem
        icon={SignOut}
        onClick={() => toast('Sign-in arrives with authentication')}
        className="text-destructive hover:text-destructive"
      >
        Log out
      </MenuItem>
    </>
  );
}

function Avatar({ className, iconClassName }: { className?: string; iconClassName?: string }) {
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-hover text-muted-foreground',
        className,
      )}
    >
      <User className={cn('size-4', iconClassName)} />
    </span>
  );
}

/** Circular gauge of credits left, with a sparkle in the middle. */
function CreditRing({ remaining, total }: { remaining: number; total: number }) {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const fraction = total > 0 ? remaining / total : 0;

  return (
    <span className="relative grid size-16 shrink-0 place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="32" cy="32" r={radius} fill="none" strokeWidth="3.5" className="stroke-hover" />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          className="stroke-credit transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <Sparkle className="size-6 text-credit" weight="fill" />
    </span>
  );
}

function Divider() {
  return <div className="my-2 h-px bg-border" />;
}

interface MenuItemProps {
  icon: AppIcon;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}

function MenuItem({ icon: Icon, onClick, className, children }: MenuItemProps) {
  return (
    <Popover.Close
      onClick={onClick}
      className={cn(
        'flex h-9 w-full items-center gap-3 px-3.5 text-left text-base font-normal text-muted-foreground transition-colors duration-150 hover:bg-white/[0.04] hover:text-white',
        className,
      )}
    >
      <Icon className="size-5 shrink-0" />
      {children}
    </Popover.Close>
  );
}
