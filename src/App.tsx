import { useEffect, useMemo, useState } from 'react';
import { SearchX, ShieldCheck } from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { FilterStrip } from './components/FilterStrip';
import { DropCard } from './components/DropCard';
import { ClaimModal } from './components/ClaimModal';
import { PostDropModal } from './components/PostDropModal';
import { HowItWorksModal } from './components/HowItWorksModal';
import { CommentsModal } from './components/CommentsModal';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from './lib/firebase';
import type {
  ClaimRecord,
  Department,
  DepartmentFilter,
  NewDropInput,
  ReferralDrop,
  SortOption,
  VerificationStatus,
} from './types/relay';

const CLAIMS_STORAGE_KEY = 'relay_claims_v1';
const SESSION_STORAGE_KEY = 'relay_session_v1';
const VALID_DEPTS: Department[] = ['Engineering', 'Design', 'Product', 'Data & AI'];
const VALID_VERIFICATION_STATUSES: VerificationStatus[] = [
  'verified_ats',
  'verified_company',
  'reachable',
];

function loadClaims(): Record<string, ClaimRecord> {
  try {
    const raw = window.localStorage.getItem(CLAIMS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
  } catch {
    // Fallback to empty map
  }
  return {};
}

function loadSessionHandle(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^anon#[a-z0-9]{4,8}$/.test(existing)) return existing;
    const hex = Math.floor(0x1000 + Math.random() * 0xefff).toString(16);
    const created = `anon#${hex}`;
    window.localStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return 'anon#7c2e';
  }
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

export default function App() {
  const [drops, setDrops] = useState<ReferralDrop[]>([]);
  const [dropsLoading, setDropsLoading] = useState(true);
  const [claims, setClaims] = useState<Record<string, ClaimRecord>>(loadClaims);
  const [sessionHandle] = useState<string>(loadSessionHandle);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [activeDept, setActiveDept] = useState<DepartmentFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [activeClaimId, setActiveClaimId] = useState<string | null>(null);
  const [activeCommentsDropId, setActiveCommentsDropId] = useState<string | null>(null);
  const [isPostOpen, setIsPostOpen] = useState(false);
  const [isHowOpen, setIsHowOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    void testFirestoreConnection();
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return unsubAuth;
  }, []);

  useEffect(() => {
    const dropsPath = 'drops';
    const dropsQuery = query(
      collection(db, dropsPath),
      where('verificationStatus', 'in', VALID_VERIFICATION_STATUSES),
      limit(50),
    );

    const unsubscribe = onSnapshot(
      dropsQuery,
      (snapshot) => {
        const docs: ReferralDrop[] = [];
        snapshot.forEach((snap) => {
          const data = snap.data();
          const dept = VALID_DEPTS.includes(data.dept)
            ? (data.dept as Department)
            : 'Engineering';
          const status = VALID_VERIFICATION_STATUSES.includes(data.verificationStatus)
            ? (data.verificationStatus as VerificationStatus)
            : 'reachable';

          docs.push({
            id: snap.id,
            ownerId: String(data.ownerId ?? ''),
            company: String(data.company ?? ''),
            dept,
            role: String(data.role ?? ''),
            note: String(data.note ?? ''),
            insider: String(data.insider ?? 'insider#0000'),
            slots: typeof data.slots === 'number' ? data.slots : 0,
            maxSlots: typeof data.maxSlots === 'number' ? data.maxSlots : 1,
            clickCount: typeof data.clickCount === 'number' ? data.clickCount : 0,
            location: String(data.location ?? 'Remote'),
            slug: String(data.slug ?? snap.id),
            atsName: String(data.atsName ?? 'ATS'),
            atsUrl: String(data.atsUrl ?? ''),
            verifiedHostname: String(data.verifiedHostname ?? ''),
            verificationStatus: status,
            verificationLabel: String(data.verificationLabel ?? 'Verified Link'),
            companyMatched: Boolean(data.companyMatched),
            atsMatched: Boolean(data.atsMatched),
            createdAt: timestampToMs(data.createdAt),
          });
        });
        setDrops(docs);
        setDropsLoading(false);
      },
      (error) => {
        setDropsLoading(false);
        handleFirestoreError(error, OperationType.LIST, dropsPath);
      },
    );

    return unsubscribe;
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CLAIMS_STORAGE_KEY, JSON.stringify(claims));
    } catch {
      // Ignore storage quota errors
    }
  }, [claims]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const filteredDrops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = drops.filter((drop) => {
      const matchesDept = activeDept === 'all' || drop.dept === activeDept;
      const matchesQuery =
        !q ||
        drop.company.toLowerCase().includes(q) ||
        drop.role.toLowerCase().includes(q) ||
        drop.location.toLowerCase().includes(q) ||
        drop.dept.toLowerCase().includes(q) ||
        drop.note.toLowerCase().includes(q) ||
        drop.verifiedHostname.toLowerCase().includes(q);
      return matchesDept && matchesQuery;
    });

    const sorted = [...list];
    if (sortBy === 'slots') {
      sorted.sort((a, b) => b.slots - a.slots || b.createdAt - a.createdAt);
    } else if (sortBy === 'clicks') {
      sorted.sort((a, b) => b.clickCount - a.clickCount || b.createdAt - a.createdAt);
    } else {
      sorted.sort((a, b) => b.createdAt - a.createdAt);
    }
    return sorted;
  }, [drops, activeDept, searchQuery, sortBy]);

  const totalOpenSlots = useMemo(
    () => drops.reduce((sum, drop) => sum + Math.max(0, drop.slots), 0),
    [drops],
  );

  const activeClaimDrop = useMemo(
    () => drops.find((d) => d.id === activeClaimId) ?? null,
    [drops, activeClaimId],
  );

  const activeCommentsDrop = useMemo(
    () => drops.find((d) => d.id === activeCommentsDropId) ?? null,
    [drops, activeCommentsDropId],
  );

  const hasActiveFilters = activeDept !== 'all' || searchQuery.trim().length > 0;

  const handleSignIn = async () => {
    await signInWithGoogle();
  };

  const handleSignOut = async () => {
    await signOutUser();
    setToastMessage('Signed out. You can still browse and apply anonymously.');
  };

  const handleConfirmClaim = (drop: ReferralDrop, relayUrl: string) => {
    const now = Date.now();
    setClaims((prev) => ({
      ...prev,
      [drop.id]: {
        dropId: drop.id,
        company: drop.company,
        role: drop.role,
        relayUrl,
        atsUrl: drop.atsUrl,
        claimedAt: now,
        expiresAt: now + 15 * 60 * 1000,
      },
    }));

    if (user && user.emailVerified && drop.slots > 0) {
      const dropRef = doc(db, 'drops', drop.id);
      updateDoc(dropRef, {
        slots: drop.slots - 1,
        clickCount: drop.clickCount + 1,
        updatedAt: serverTimestamp(),
      }).catch((error) => {
        handleFirestoreError(error, OperationType.UPDATE, `drops/${drop.id}`);
      });
    }

    setToastMessage(`Opening verified ${drop.company} referral link.`);
  };

  const handlePublishDrop = async (input: NewDropInput) => {
    if (!user || !input.verification.verified) {
      throw new Error('Authentication and link verification are required.');
    }

    const vStatus: VerificationStatus =
      input.verification.verificationStatus === 'flagged'
        ? 'reachable'
        : input.verification.verificationStatus;

    const randNum = Math.floor(1000 + Math.random() * 9000);
    const slugCompany =
      input.company
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 12) || 'relay';
    const docId = `drop-${Date.now()}-${randNum}`;
    const slug = `${randNum}-${slugCompany}`;

    const payload = {
      ownerId: user.uid,
      company: input.company.slice(0, 80),
      dept: input.dept,
      role: input.role.slice(0, 120),
      note: input.note.slice(0, 300),
      insider: `insider#${randNum}`,
      location: input.location.slice(0, 80),
      slug,
      atsName: input.verification.atsName.slice(0, 40),
      atsUrl: input.verification.finalUrl.slice(0, 600),
      verifiedHostname: input.verification.hostname.slice(0, 200),
      verificationStatus: vStatus,
      verificationLabel: input.verification.verificationLabel.slice(0, 60),
      companyMatched: Boolean(input.verification.companyMatched),
      atsMatched: Boolean(input.verification.atsMatched),
      slots: input.slots,
      maxSlots: input.slots,
      clickCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'drops', docId), payload);
      setActiveDept('all');
      setSearchQuery('');
      setSortBy('newest');
      setToastMessage(`Published verified referral drop for ${payload.company}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `drops/${docId}`);
    }
  };

  const handleDeleteDrop = async (drop: ReferralDrop) => {
    if (!user || drop.ownerId !== user.uid) return;
    try {
      await deleteDoc(doc(db, 'drops', drop.id));
      if (activeCommentsDropId === drop.id) setActiveCommentsDropId(null);
      if (activeClaimId === drop.id) setActiveClaimId(null);
      setToastMessage(`Removed ${drop.company} referral drop.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `drops/${drop.id}`);
    }
  };

  const handleResetFilters = () => {
    setActiveDept('all');
    setSearchQuery('');
  };

  const handleCycleSort = () => {
    setSortBy((prev) =>
      prev === 'newest' ? 'slots' : prev === 'slots' ? 'clicks' : 'newest',
    );
  };

  const sortLabel =
    sortBy === 'newest'
      ? 'Sorted by newest'
      : sortBy === 'slots'
        ? 'Sorted by most slots'
        : 'Sorted by most applies';

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <Header
        sessionHandle={sessionHandle}
        user={user}
        onSignOut={handleSignOut}
        onOpenHow={() => setIsHowOpen(true)}
        onOpenPost={() => setIsPostOpen(true)}
        onResetHome={handleResetFilters}
      />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-gutter-md sm:px-gutter-xl py-gutter-xl flex flex-col gap-gutter-xl">
        <HeroSection
          activeDropsCount={drops.length}
          totalOpenSlots={totalOpenSlots}
        />

        <FilterStrip
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          activeDept={activeDept}
          onDeptChange={setActiveDept}
        />

        <section
          aria-label="Available referral drops"
          className="flex flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between gap-gutter-md">
            <p className="font-mono text-mono-sm text-outline tabular-nums">
              {dropsLoading
                ? 'Loading verified drops...'
                : `Showing ${filteredDrops.length} verified ${filteredDrops.length === 1 ? 'drop' : 'drops'}`}
            </p>
            <button
              type="button"
              onClick={handleCycleSort}
              title="Click to cycle sort order"
              className="font-mono text-mono-sm text-on-surface-variant hover:text-primary transition-colors duration-state-change ease-state-change cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-xs whitespace-nowrap"
            >
              {sortLabel}
            </button>
          </div>

          {dropsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="h-52 bg-surface-container-low border border-outline-variant rounded-sm animate-pulse"
                />
              ))}
            </div>
          ) : filteredDrops.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
              {filteredDrops.map((drop) => (
                <DropCard
                  key={drop.id}
                  drop={drop}
                  isClaimedBySession={Boolean(claims[drop.id])}
                  isOwner={Boolean(user && drop.ownerId === user.uid)}
                  onClaim={(selected) => setActiveClaimId(selected.id)}
                  onOpenComments={(selected) => setActiveCommentsDropId(selected.id)}
                  onDelete={handleDeleteDrop}
                />
              ))}
            </div>
          ) : hasActiveFilters ? (
            <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
              <SearchX
                className="w-8 h-8 text-outline"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-lg text-on-surface">
                  No matching referral drops
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  Try clearing your search or switching department filters.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-gutter-md py-gutter-sm bg-surface-container-high text-on-surface rounded-sm border border-outline-variant hover:border-outline font-label text-label-lg cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
              <ShieldCheck
                className="w-8 h-8 text-primary"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="flex flex-col gap-gutter-xs max-w-md">
                <h2 className="font-title text-title-lg text-on-surface">
                  No referral drops yet
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  Post a verified company or ATS referral link so job seekers can apply directly and share anonymous workspace notes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPostOpen(true)}
                className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm bg-primary text-on-primary rounded-sm border border-primary hover:bg-primary-container hover:text-on-primary-container font-label text-label-lg cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <ShieldCheck className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
                <span>Post Referral Link</span>
              </button>
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-outline-variant bg-surface">
        <div className="max-w-[1200px] mx-auto px-gutter-md sm:px-gutter-xl py-gutter-lg flex flex-col sm:flex-row items-center justify-between gap-gutter-md">
          <p className="font-mono text-mono-sm text-outline text-center sm:text-left">
            Relay • Live company &amp; ATS link verification • No cookies or tracking
          </p>
          <div className="flex items-center gap-gutter-md font-mono text-mono-sm text-on-surface-variant">
            <span>Links expire after slot limit</span>
          </div>
        </div>
      </footer>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-gutter-lg right-gutter-lg z-40 px-gutter-md py-gutter-sm bg-surface-container-high border border-primary rounded-sm font-mono text-mono-sm text-primary"
        >
          {toastMessage}
        </div>
      )}

      <ClaimModal
        drop={activeClaimDrop}
        existingClaim={activeClaimId ? claims[activeClaimId] ?? null : null}
        onClose={() => setActiveClaimId(null)}
        onConfirmClaim={handleConfirmClaim}
      />

      <CommentsModal
        drop={activeCommentsDrop}
        user={user}
        sessionHandle={sessionHandle}
        onSignIn={handleSignIn}
        onClose={() => setActiveCommentsDropId(null)}
        onNotify={(msg) => setToastMessage(msg)}
      />

      <PostDropModal
        isOpen={isPostOpen}
        user={user}
        authLoading={authLoading}
        onSignIn={handleSignIn}
        onClose={() => setIsPostOpen(false)}
        onSubmit={handlePublishDrop}
      />

      <HowItWorksModal
        isOpen={isHowOpen}
        onClose={() => setIsHowOpen(false)}
      />
    </div>
  );
}
