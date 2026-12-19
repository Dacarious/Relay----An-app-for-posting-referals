import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Trash2, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { COMMENT_TOPICS } from '../data/constants';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type {
  CommentTopic,
  ReferralDrop,
  WorkspaceComment,
} from '../types/relay';

interface CommentsModalProps {
  drop: ReferralDrop | null;
  user: User | null;
  sessionHandle: string;
  onSignIn: () => Promise<void>;
  onClose: () => void;
  onNotify: (message: string) => void;
}

function timestampToMs(value: unknown): number {
  if (typeof value === 'number') return value;
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as Timestamp).toMillis === 'function'
  ) {
    return (value as Timestamp).toMillis();
  }
  return Date.now();
}

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function CommentsModal({
  drop,
  user,
  sessionHandle,
  onSignIn,
  onClose,
  onNotify,
}: CommentsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [comments, setComments] = useState<WorkspaceComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [topic, setTopic] = useState<CommentTopic>('Culture');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (drop) {
      setErrorMessage('');
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
      setComments([]);
    }
  }, [drop]);

  useEffect(() => {
    if (!drop) return;
    setLoading(true);
    const commentsPath = `drops/${drop.id}/comments`;
    const q = query(
      collection(db, commentsPath),
      where('dropId', '==', drop.id),
      limit(50),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: WorkspaceComment[] = [];
        snapshot.forEach((snap) => {
          const data = snap.data();
          const safeTopic = COMMENT_TOPICS.includes(data.topic)
            ? (data.topic as CommentTopic)
            : 'General';
          list.push({
            id: snap.id,
            ownerId: String(data.ownerId ?? ''),
            dropId: String(data.dropId ?? drop.id),
            handle: String(data.handle ?? 'anon#0000'),
            topic: safeTopic,
            body: String(data.body ?? ''),
            createdAt: timestampToMs(data.createdAt),
          });
        });
        list.sort((a, b) => b.createdAt - a.createdAt);
        setComments(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, commentsPath);
      },
    );

    return unsubscribe;
  }, [drop]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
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
    if (!drop) return;

    const trimmed = body.trim();
    if (trimmed.length < 2) {
      setErrorMessage('Write at least 2 characters before posting.');
      return;
    }
    if (!user) {
      setErrorMessage('Sign in with Google to post an anonymous comment.');
      return;
    }

    setErrorMessage('');
    setSubmitting(true);
    const commentId = `c-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const commentPath = `drops/${drop.id}/comments/${commentId}`;
    const safeHandle = /^anon#[a-z0-9]{4,8}$/.test(sessionHandle)
      ? sessionHandle
      : 'anon#7c2e';

    try {
      await setDoc(doc(db, 'drops', drop.id, 'comments', commentId), {
        ownerId: user.uid,
        dropId: drop.id,
        handle: safeHandle,
        topic,
        body: trimmed.slice(0, 500),
        createdAt: serverTimestamp(),
      });
      setBody('');
      onNotify(`Posted anonymous note on ${drop.company}.`);
    } catch (error) {
      setErrorMessage('Could not post your comment. Please try again.');
      handleFirestoreError(error, OperationType.CREATE, commentPath);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (comment: WorkspaceComment) => {
    if (!drop || !user || comment.ownerId !== user.uid) return;
    const commentPath = `drops/${drop.id}/comments/${comment.id}`;
    try {
      await deleteDoc(doc(db, 'drops', drop.id, 'comments', comment.id));
      onNotify('Comment deleted.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, commentPath);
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

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdropClick}
      aria-labelledby="comments-modal-title"
      className="bg-surface-container border border-outline-variant rounded-md text-on-surface w-[calc(100%-2rem)] max-w-xl p-0 m-auto max-h-[88vh] flex flex-col"
    >
      <header className="p-gutter-lg border-b border-outline-variant flex items-start justify-between gap-gutter-md shrink-0">
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <span className="font-mono text-mono-sm text-primary">
            {drop.company.toUpperCase()} • WORKSPACE NOTES
          </span>
          <h2
            id="comments-modal-title"
            className="font-headline text-headline-md text-on-surface"
          >
            {drop.role}
          </h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Share anonymous feedback about the workspace, culture, team, or interview process.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close comments"
          className="inline-flex items-center justify-center w-8 h-8 bg-surface-container-low text-on-surface-variant rounded-sm border border-outline-variant hover:text-on-surface hover:border-outline cursor-pointer shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md">
        {loading ? (
          <div className="flex flex-col gap-gutter-sm">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-20 bg-surface-container-low border border-outline-variant rounded-sm animate-pulse"
              />
            ))}
          </div>
        ) : comments.length === 0 ? (
          <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-lg text-center flex flex-col items-center gap-gutter-xs">
            <MessageSquare
              className="w-6 h-6 text-outline"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <p className="font-title text-title-md text-on-surface">
              No workspace notes yet
            </p>
            <p className="font-body text-body-md text-on-surface-variant">
              Be the first to share what working or interviewing at {drop.company} is like.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {comments.map((comment) => (
              <li
                key={comment.id}
                className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md flex flex-col gap-gutter-xs"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <div className="flex flex-wrap items-center gap-gutter-sm font-mono text-mono-sm text-outline tabular-nums">
                    <span className="text-secondary">{comment.handle}</span>
                    <span aria-hidden="true">•</span>
                    <span className="text-on-surface-variant">{comment.topic}</span>
                    <span aria-hidden="true">•</span>
                    <span>{formatRelativeTime(comment.createdAt)}</span>
                  </div>
                  {user && comment.ownerId === user.uid && (
                    <button
                      type="button"
                      onClick={() => handleDelete(comment)}
                      aria-label="Delete your comment"
                      className="inline-flex items-center justify-center p-1 text-outline hover:text-error rounded-xs cursor-pointer shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <Trash2 className="w-[14px] h-[14px]" strokeWidth={2} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <p className="font-body text-body-md text-on-surface whitespace-pre-wrap break-words">
                  {comment.body}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-gutter-lg border-t border-outline-variant flex flex-col gap-gutter-sm shrink-0 bg-surface-container"
      >
        {!user ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md">
            <span className="font-body text-body-md text-on-surface-variant">
              Sign in with Google to comment anonymously. Your name and email stay private.
            </span>
            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="px-gutter-md py-gutter-sm bg-primary text-on-primary rounded-sm border border-primary hover:bg-primary-container font-label text-label-lg cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {signingIn ? 'Signing in...' : 'Sign in to Comment'}
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-wrap items-center gap-gutter-xs">
                {COMMENT_TOPICS.map((item) => {
                  const selected = topic === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setTopic(item)}
                      className={
                        selected
                          ? 'px-gutter-sm py-gutter-xs rounded-xs bg-primary text-on-primary border border-primary font-mono text-mono-sm cursor-pointer whitespace-nowrap'
                          : 'px-gutter-sm py-gutter-xs rounded-xs bg-surface-container-low text-on-surface-variant border border-outline-variant hover:border-outline hover:text-on-surface font-mono text-mono-sm cursor-pointer whitespace-nowrap'
                      }
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <span className="font-mono text-mono-sm text-outline tabular-nums">
                {body.length}/500
              </span>
            </div>

            <div className="flex items-end gap-gutter-sm">
              <textarea
                rows={2}
                maxLength={500}
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder={`Share an anonymous note about ${drop.company}...`}
                className="flex-1 min-w-0 px-gutter-md py-gutter-sm bg-surface-container-lowest text-on-surface placeholder-outline border border-outline-variant rounded-sm font-body text-body-md resize-none focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || body.trim().length < 2}
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm bg-primary text-on-primary rounded-sm border border-primary hover:bg-primary-container font-label text-label-lg cursor-pointer shrink-0 whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Send className="w-[16px] h-[16px]" strokeWidth={2} aria-hidden="true" />
                <span>{submitting ? 'Posting' : 'Post'}</span>
              </button>
            </div>
          </>
        )}

        {errorMessage && (
          <p className="font-mono text-mono-sm text-error" role="alert">
            {errorMessage}
          </p>
        )}
      </form>
    </dialog>
  );
}
