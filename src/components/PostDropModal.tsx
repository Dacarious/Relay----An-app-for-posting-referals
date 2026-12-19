import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { DEPARTMENTS } from '../data/constants';
import type {
  Department,
  LinkVerificationReport,
  NewDropInput,
} from '../types/relay';

interface PostDropModalProps {
  isOpen: boolean;
  user: User | null;
  authLoading: boolean;
  onSignIn: () => Promise<void>;
  onClose: () => void;
  onSubmit: (input: NewDropInput) => Promise<void>;
}

export function PostDropModal({
  isOpen,
  user,
  authLoading,
  onSignIn,
  onClose,
  onSubmit,
}: PostDropModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [company, setCompany] = useState('');
  const [dept, setDept] = useState<Department>('Engineering');
  const [role, setRole] = useState('');
  const [atsUrl, setAtsUrl] = useState('');
  const [location, setLocation] = useState('');
  const [slots, setSlots] = useState(3);
  const [note, setNote] = useState('');

  const [verifying, setVerifying] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [verification, setVerification] =
    useState<LinkVerificationReport | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      setErrorMessage('');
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

  const resetVerification = () => {
    if (verification) setVerification(null);
    if (errorMessage) setErrorMessage('');
  };

  const handleVerifyLink = async () => {
    const trimmedUrl = atsUrl.trim();
    const trimmedCompany = company.trim();
    if (!trimmedUrl) {
      setErrorMessage('Paste your referral or job application URL first.');
      return;
    }

    setErrorMessage('');
    setVerifying(true);
    setVerification(null);

    try {
      const response = await fetch('/api/verify-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmedUrl, company: trimmedCompany }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data?.error || 'Could not verify this link right now.');
        return;
      }

      setVerification(data as LinkVerificationReport);
    } catch {
      setErrorMessage('Network error while verifying the link. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setErrorMessage('');
    try {
      await onSignIn();
    } catch {
      setErrorMessage('Google sign-in was cancelled or blocked. Please try again.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!verification || !verification.verified) {
      setErrorMessage('Please verify that your referral link is legitimate before publishing.');
      return;
    }

    if (!user) {
      setErrorMessage('Sign in with Google above to publish to the shared feed.');
      return;
    }

    setPublishing(true);
    try {
      await onSubmit({
        company: company.trim() || 'Company',
        dept,
        role: role.trim() || 'Open Role',
        location: location.trim() || 'Remote',
        slots,
        note:
          note.trim() ||
          `Verified ${verification.atsName} referral link. Employee identity stripped on publish.`,
        verification,
      });

      setCompany('');
      setDept('Engineering');
      setRole('');
      setAtsUrl('');
      setLocation('');
      setSlots(3);
      setNote('');
      setVerification(null);
      setErrorMessage('');
      onClose();
    } catch {
      setErrorMessage('Could not publish your referral drop. Please try again.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdropClick}
      aria-labelledby="post-modal-title"
      aria-describedby="post-modal-desc"
      className="bg-surface-container border border-outline-variant rounded-md text-on-surface w-[calc(100%-2rem)] max-w-lg p-0 m-auto max-h-[90vh] overflow-y-auto"
    >
      <header className="p-gutter-lg border-b border-outline-variant flex items-start justify-between gap-gutter-md sticky top-0 bg-surface-container z-10">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-tertiary">
            VERIFIED INSIDER DROP
          </span>
          <h2
            id="post-modal-title"
            className="font-headline text-headline-md text-on-surface"
          >
            Post a Referral Link
          </h2>
          <p
            id="post-modal-desc"
            className="font-body text-body-md text-on-surface-variant"
          >
            We verify your link points to a legitimate company or ATS before it goes live for everyone.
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

      <form onSubmit={handleSubmit} className="p-gutter-lg flex flex-col gap-gutter-md">
        {!authLoading && !user && (
          <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">
                Sign in to publish live
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                Your name and email are never shown publicly. Only your verified drop appears on Relay.
              </span>
            </div>
            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="px-gutter-md py-gutter-sm bg-surface-container-high text-on-surface rounded-sm border border-outline-variant hover:border-primary font-label text-label-lg cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Company</span>
            <input
              type="text"
              required
              maxLength={80}
              value={company}
              onChange={(e) => {
                setCompany(e.target.value);
                resetVerification();
              }}
              placeholder="e.g., Stripe"
              className="w-full px-gutter-md py-gutter-sm bg-surface-container-lowest text-on-surface placeholder-outline border border-outline-variant rounded-sm font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Department</span>
            <select
              value={dept}
              onChange={(e) => setDept(e.target.value as Department)}
              className="w-full px-gutter-md py-gutter-sm bg-surface-container-lowest text-on-surface border border-outline-variant rounded-sm font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            >
              {DEPARTMENTS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">Role title</span>
          <input
            type="text"
            required
            maxLength={120}
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="e.g., Backend Engineer, Core Platform"
            className="w-full px-gutter-md py-gutter-sm bg-surface-container-lowest text-on-surface placeholder-outline border border-outline-variant rounded-sm font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </label>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">
            ATS or Company Referral URL
          </span>
          <div className="flex items-stretch gap-gutter-sm">
            <input
              type="url"
              required
              maxLength={600}
              value={atsUrl}
              onChange={(e) => {
                setAtsUrl(e.target.value);
                resetVerification();
              }}
              placeholder="https://boards.greenhouse.io/company/jobs/123"
              className="flex-1 min-w-0 px-gutter-md py-gutter-sm bg-surface-container-lowest text-on-surface placeholder-outline border border-outline-variant rounded-sm font-mono text-mono-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={handleVerifyLink}
              disabled={verifying || !atsUrl.trim()}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm bg-surface-container-high text-on-surface rounded-sm border border-outline-variant hover:border-primary font-label text-label-lg cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {verifying ? (
                <>
                  <Loader2 className="w-[16px] h-[16px] animate-spin" aria-hidden="true" />
                  <span>Checking</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-[16px] h-[16px] text-primary" aria-hidden="true" />
                  <span>Verify Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {verification && (
          <div
            className={`bg-surface-container-low border rounded-sm p-gutter-md flex flex-col gap-gutter-sm ${
              verification.verified ? 'border-primary' : 'border-error'
            }`}
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                {verification.verified ? (
                  <CheckCircle2
                    className="w-[18px] h-[18px] text-primary shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    className="w-[18px] h-[18px] text-error shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`font-label text-label-lg ${
                    verification.verified ? 'text-primary' : 'text-error'
                  }`}
                >
                  {verification.verificationLabel}
                </span>
              </div>
              {verification.hostname && (
                <span className="font-mono text-mono-sm text-outline truncate">
                  {verification.hostname}
                </span>
              )}
            </div>

            <ul className="flex flex-col gap-gutter-xs">
              {verification.checks.map((check) => (
                <li
                  key={check.id}
                  className="flex items-start gap-gutter-sm font-body text-body-md"
                >
                  {check.passed ? (
                    <CheckCircle2
                      className="w-[15px] h-[15px] text-secondary shrink-0 mt-1"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="w-[15px] h-[15px] text-error shrink-0 mt-1"
                      aria-hidden="true"
                    />
                  )}
                  <div className="flex flex-col">
                    <span className="text-on-surface">{check.label}</span>
                    <span className="text-on-surface-variant text-label-md">
                      {check.detail}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            {!verification.verified && verification.rejectionReason && (
              <p className="font-mono text-mono-sm text-error pt-gutter-xs border-t border-outline-variant">
                {verification.rejectionReason}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">
              Location / Level
            </span>
            <input
              type="text"
              maxLength={80}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Remote / L4"
              className="w-full px-gutter-md py-gutter-sm bg-surface-container-lowest text-on-surface placeholder-outline border border-outline-variant rounded-sm font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Slot limit</span>
            <select
              value={slots}
              onChange={(e) => setSlots(Number(e.target.value))}
              className="w-full px-gutter-md py-gutter-sm bg-surface-container-lowest text-on-surface border border-outline-variant rounded-sm font-mono text-mono-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            >
              <option value={2}>2 slots</option>
              <option value={3}>3 slots</option>
              <option value={5}>5 slots</option>
              <option value={10}>10 slots</option>
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">
            Short note <span className="text-outline">(optional)</span>
          </span>
          <input
            type="text"
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g., Team focus, level range, or review window"
            className="w-full px-gutter-md py-gutter-sm bg-surface-container-lowest text-on-surface placeholder-outline border border-outline-variant rounded-sm font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </label>

        {errorMessage && (
          <p className="font-mono text-mono-sm text-error" role="alert">
            {errorMessage}
          </p>
        )}

        <footer className="pt-gutter-md border-t border-outline-variant flex items-center justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-md py-gutter-sm bg-surface-container-high text-on-surface rounded-sm border border-outline-variant hover:border-outline cursor-pointer font-label text-label-lg whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={publishing || !verification?.verified || !user}
            className="px-gutter-md py-gutter-sm bg-primary text-on-primary rounded-sm border border-primary hover:bg-primary-container hover:text-on-primary-container cursor-pointer font-label text-label-lg whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            {publishing ? 'Publishing...' : 'Publish Verified Drop'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
