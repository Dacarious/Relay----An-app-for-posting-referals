import { Lock, LogOut, Network, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';

interface HeaderProps {
  sessionHandle: string;
  user: User | null;
  onSignOut: () => void;
  onOpenHow: () => void;
  onOpenPost: () => void;
  onResetHome: () => void;
}

export function Header({
  sessionHandle,
  user,
  onSignOut,
  onOpenHow,
  onOpenPost,
  onResetHome,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant">
      <div className="max-w-[1200px] mx-auto px-gutter-md sm:px-gutter-xl py-gutter-md flex items-center justify-between gap-gutter-md lg:gap-gutter-lg">
        <div className="flex items-center gap-gutter-lg min-w-0">
          <button
            type="button"
            onClick={onResetHome}
            className="flex items-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-sm bg-primary text-on-primary flex items-center justify-center shrink-0">
              <Network className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="font-headline text-title-lg text-on-surface">
              Relay
            </span>
            <span className="hidden sm:inline-flex px-gutter-sm py-gutter-xs rounded-xs bg-surface-container-low border border-outline-variant font-mono text-mono-sm text-outline">
              ZERO-IDENTITY
            </span>
          </button>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={onResetHome}
              aria-current="page"
              className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface font-label text-label-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              Browse Drops
            </button>
            <button
              type="button"
              onClick={onOpenHow}
              className="px-gutter-md py-gutter-sm rounded-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors duration-state-change ease-state-change font-label text-label-lg cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              How Relay Works
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-gutter-md shrink-0">
          <span
            className="hidden lg:inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-secondary tabular-nums whitespace-nowrap shrink-0"
            title="Your public listings stay anonymous under this session handle"
          >
            <Lock className="w-[15px] h-[15px]" strokeWidth={2} aria-hidden="true" />
            <span>Session: {sessionHandle}</span>
          </span>
          {user && (
            <button
              type="button"
              onClick={onSignOut}
              title="Sign out of poster account"
              className="hidden sm:inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-outline font-mono text-mono-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-[14px] h-[14px]" strokeWidth={2} aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPost}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm bg-primary text-on-primary rounded-sm border border-primary hover:bg-primary-container hover:text-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
            <span className="font-label text-label-lg">Post Referral Link</span>
          </button>
        </div>
      </div>
    </header>
  );
}
