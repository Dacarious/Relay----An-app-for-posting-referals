import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface HowItWorksModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HowItWorksModal({ isOpen, onClose }: HowItWorksModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdropClick}
      aria-labelledby="how-modal-title"
      className="bg-surface-container border border-outline-variant rounded-md text-on-surface w-[calc(100%-2rem)] max-w-lg p-0 m-auto"
    >
      <header className="p-gutter-lg border-b border-outline-variant flex items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h2
            id="how-modal-title"
            className="font-headline text-headline-md text-on-surface"
          >
            How Relay Keeps Both Sides Anonymous
          </h2>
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
        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-title text-title-md text-primary">
            1. Employees verify via work domain
          </h3>
          <p className="font-body text-body-md text-on-surface-variant">
            A one-time cryptographic check confirms company employment, then discards
            the email address and issues a pseudonymous handle.
          </p>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-title text-title-md text-primary">
            2. Seekers claim a blind relay link
          </h3>
          <p className="font-body text-body-md text-on-surface-variant">
            Clicking Claim generates a single-use URL that forwards you to the official
            ATS referral form without creating a Relay profile.
          </p>
        </div>
      </div>

      <footer className="p-gutter-lg border-t border-outline-variant flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-gutter-md py-gutter-sm bg-primary text-on-primary rounded-sm border border-primary hover:bg-primary-container hover:text-on-primary-container cursor-pointer font-label text-label-lg whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Got It
        </button>
      </footer>
    </dialog>
  );
}
