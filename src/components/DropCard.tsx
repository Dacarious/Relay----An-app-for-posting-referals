import { MessageSquare, Trash2 } from 'lucide-react';
import type { ReferralDrop } from '../types/relay';

interface DropCardProps {
  drop: ReferralDrop;
  isClaimedBySession: boolean;
  isOwner: boolean;
  onClaim: (drop: ReferralDrop) => void;
  onOpenComments: (drop: ReferralDrop) => void;
  onDelete: (drop: ReferralDrop) => void;
}

export function DropCard({
  drop,
  isClaimedBySession,
  isOwner,
  onClaim,
  onOpenComments,
  onDelete,
}: DropCardProps) {
  const isExhausted = drop.slots <= 0;
  const slotText = isExhausted
    ? '0 slots left'
    : drop.slots === 1
      ? '1 slot left'
      : `${drop.slots} slots left`;

  return (
    <article className="bg-surface-container-low border border-outline-variant hover:border-outline rounded-sm p-gutter-lg flex flex-col justify-between gap-gutter-md transition-colors duration-state-change ease-state-change h-full">
      <header className="flex items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-label text-label-md text-on-surface-variant">
              {drop.company} • {drop.dept}
            </span>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs bg-secondary-container text-on-secondary-container font-mono text-mono-sm whitespace-nowrap shrink-0">
              {drop.verificationLabel}
            </span>
          </div>
          <h2 className="font-title text-title-lg text-on-surface">
            {drop.role}
          </h2>
        </div>
        <span
          className={`font-mono text-mono-sm tabular-nums shrink-0 whitespace-nowrap ${
            isExhausted ? 'text-outline' : 'text-tertiary'
          }`}
        >
          {slotText}
        </span>
      </header>

      <div className="flex flex-col gap-gutter-sm">
        <p className="font-body text-body-md text-on-surface-variant text-pretty">
          {drop.note}
        </p>
        <div className="flex flex-wrap items-center gap-gutter-sm font-mono text-mono-sm text-outline tabular-nums">
          <span>{drop.insider}</span>
          <span aria-hidden="true">•</span>
          <span>{drop.verifiedHostname}</span>
          {drop.clickCount > 0 && (
            <>
              <span aria-hidden="true">•</span>
              <span>
                {drop.clickCount} {drop.clickCount === 1 ? 'apply' : 'applies'}
              </span>
            </>
          )}
          {isClaimedBySession && (
            <>
              <span aria-hidden="true">•</span>
              <span className="text-primary">Claimed</span>
            </>
          )}
        </div>
      </div>

      <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <span className="font-label text-label-md text-on-surface-variant truncate">
            {drop.location}
          </span>
          <button
            type="button"
            onClick={() => onOpenComments(drop)}
            className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-sm bg-surface-container text-on-surface-variant border border-outline-variant hover:border-outline hover:text-on-surface font-mono text-mono-sm cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <MessageSquare className="w-[14px] h-[14px]" strokeWidth={2} aria-hidden="true" />
            <span>Comments</span>
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={() => onDelete(drop)}
              aria-label={`Delete ${drop.role} listing`}
              title="Remove your posted drop"
              className="inline-flex items-center justify-center p-1 text-outline hover:text-error rounded-xs transition-colors cursor-pointer shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Trash2 className="w-[15px] h-[15px]" strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => onClaim(drop)}
          disabled={isExhausted && !isClaimedBySession}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm bg-primary text-on-primary rounded-sm border border-primary hover:bg-primary-container hover:text-on-primary-container transition-colors duration-state-change ease-state-change cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="font-label text-label-lg">
            {isExhausted && !isClaimedBySession
              ? 'Slots Claimed'
              : isClaimedBySession
                ? 'Open Apply Link'
                : 'Claim Anonymous Link'}
          </span>
        </button>
      </footer>
    </article>
  );
}
