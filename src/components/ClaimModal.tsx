import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, ShieldCheck, X } from 'lucide-react';
import { safeExternalUrl } from '../lib/urlSafety';
import type { ClaimRecord, ReferralDrop } from '../types/relay';

interface ClaimModalProps {
  drop: ReferralDrop | null;
  existingClaim: ClaimRecord | null;
  onClose: () => void;
  onConfirmClaim: (drop: ReferralDrop, relayUrl: string) => void;
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ClaimModal({
  drop,
  existingClaim,
  onClose,
  onConfirmClaim,
}: ClaimModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [remainingMs, setRemainingMs] = useState(15 * 60 * 1000);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (drop) {
      setCopied(false);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [drop]);

  useEffect(() => {
    if (!existingClaim) return;
    const tick = () => setRemainingMs(existingClaim.expiresAt - Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [existingClaim]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  if (!drop) {
    return (
      <dialog
        ref={dialogRef}
        className="bg-surface-container border border-outline-variant rounded-md text-on-surface w-[calc(100%-2rem)] max-w-lg p-0 m-auto"
      />
    );
  }

  const safeApplyUrl = safeExternalUrl(drop.atsUrl);
  const displayUrl = safeApplyUrl ?? drop.atsUrl;

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(displayUrl);
      } else if (inputRef.current) {
        inputRef.current.select();
        document.execCommand('copy');
      }
    } catch {
      if (inputRef.current) {
        inputRef.current.select();
      }
    }
    setCopied(true);
  };

  const handleApplyClick = () => {
    if (!existingClaim && drop.slots > 0) {
      onConfirmClaim(drop, displayUrl);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdropClick}
      aria-labelledby="claim-modal-title"
      aria-describedby="claim-modal-desc"
      className="bg-surface-container border border-outline-variant rounded-md text-on-surface w-[calc(100%-2rem)] max-w-lg p-0 m-auto"
    >
      <header className="p-gutter-lg border-b border-outline-variant flex items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <span className="font-mono text-mono-sm text-primary">
            {drop.company.toUpperCase()} • {drop.dept.toUpperCase()}
          </span>
          <h2
            id="claim-modal-title"
            className="font-headline text-headline-md text-on-surface"
          >
            {drop.role}
          </h2>
          <p
            id="claim-modal-desc"
            className="font-body text-body-md text-on-surface-variant"
          >
            Verified link on{' '}
            <span className="font-mono text-mono-sm text-on-surface">
              {drop.verifiedHostname}
            </span>
            . Click below to apply directly without exposing your identity to Relay.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="inline-flex items-center justify-center w-8 h-8 bg-surface-container-low text-on-surface-variant rounded-sm border border-outline-variant hover:text-on-surface hover:border-outline cursor-pointer shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <div className="p-gutter-lg flex flex-col gap-gutter-md">
        <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <ShieldCheck
                className="w-[18px] h-[18px] text-primary shrink-0"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span className="font-label text-label-lg text-on-surface">
                Verified Handoff • {drop.verificationLabel}
              </span>
            </div>
            {existingClaim && (
              <span className="font-mono text-mono-sm text-tertiary tabular-nums">
                {formatCountdown(remainingMs)}
              </span>
            )}
          </div>
          <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-on-surface-variant">
            <li className="flex items-start gap-gutter-sm">
              <Check
                className="w-[16px] h-[16px] text-secondary shrink-0 mt-0.5"
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <span>
                Link verified over HTTPS for{' '}
                <span className="font-mono text-mono-sm text-on-surface">
                  {drop.verifiedHostname}
                </span>
                .
              </span>
            </li>
            <li className="flex items-start gap-gutter-sm">
              <Check
                className="w-[16px] h-[16px] text-secondary shrink-0 mt-0.5"
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <span>
                The referring employee (
                <span className="font-mono text-mono-sm text-on-surface">
                  {drop.insider}
                </span>
                ) never sees your name or Relay session.
              </span>
            </li>
            <li className="flex items-start gap-gutter-sm">
              <Check
                className="w-[16px] h-[16px] text-secondary shrink-0 mt-0.5"
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <span>
                Apply directly on the official {drop.atsName} application page.
              </span>
            </li>
          </ul>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface-variant">
            Direct verified referral URL
          </span>
          <div className="flex items-center gap-gutter-sm">
            <input
              ref={inputRef}
              type="text"
              readOnly
              value={displayUrl}
              onClick={() => inputRef.current?.select()}
              className="flex-1 min-w-0 px-gutter-md py-gutter-sm bg-surface-container-lowest text-primary border border-outline-variant rounded-sm font-mono text-mono-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-gutter-md py-gutter-sm bg-surface-container-high text-on-surface rounded-sm border border-outline-variant hover:border-outline font-label text-label-lg cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              {copied ? 'Copied' : 'Copy URL'}
            </button>
          </div>
          {copied && (
            <span className="font-mono text-mono-sm text-primary">
              Copied direct apply link to clipboard.
            </span>
          )}
        </div>
      </div>

      <footer className="p-gutter-lg border-t border-outline-variant flex items-center justify-end gap-gutter-sm">
        <button
          type="button"
          onClick={onClose}
          className="px-gutter-md py-gutter-sm bg-surface-container-high text-on-surface rounded-sm border border-outline-variant hover:border-outline cursor-pointer whitespace-nowrap font-label text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Close
        </button>

        {safeApplyUrl ? (
          <a
            href={safeApplyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleApplyClick}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm bg-primary text-on-primary rounded-sm border border-primary hover:bg-primary-container hover:text-on-primary-container cursor-pointer whitespace-nowrap font-label text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span>Open ATS Anonymously</span>
            <ArrowUpRight className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
          </a>
        ) : (
          <span className="font-mono text-mono-sm text-error">
            Link unavailable
          </span>
        )}
      </footer>
    </dialog>
  );
}
