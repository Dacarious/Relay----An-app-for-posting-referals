export type Department = 'Engineering' | 'Design' | 'Product' | 'Data & AI';

export type DepartmentFilter = 'all' | Department;

export type SortOption = 'newest' | 'slots' | 'clicks';

export type CommentTopic =
  | 'Culture'
  | 'Interview'
  | 'Team'
  | 'Compensation'
  | 'General';

export type VerificationStatus =
  | 'verified_ats'
  | 'verified_company'
  | 'reachable';

export interface VerificationCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface LinkVerificationReport {
  verified: boolean;
  verificationStatus: VerificationStatus | 'flagged';
  verificationLabel: string;
  atsName: string;
  hostname: string;
  httpsValid: boolean;
  atsMatched: boolean;
  companyMatched: boolean;
  reachable: boolean | null;
  httpStatus: number | null;
  finalUrl: string;
  checks: VerificationCheck[];
  checkedAt: string;
  rejectionReason?: string;
}

export interface ReferralDrop {
  id: string;
  ownerId: string;
  company: string;
  dept: Department;
  role: string;
  note: string;
  insider: string;
  slots: number;
  maxSlots: number;
  clickCount: number;
  location: string;
  slug: string;
  atsName: string;
  atsUrl: string;
  verifiedHostname: string;
  verificationStatus: VerificationStatus;
  verificationLabel: string;
  companyMatched: boolean;
  atsMatched: boolean;
  createdAt: number;
}

export interface WorkspaceComment {
  id: string;
  ownerId: string;
  dropId: string;
  handle: string;
  topic: CommentTopic;
  body: string;
  createdAt: number;
}

export interface ClaimRecord {
  dropId: string;
  company: string;
  role: string;
  relayUrl: string;
  atsUrl: string;
  claimedAt: number;
  expiresAt: number;
}

export interface NewDropInput {
  company: string;
  dept: Department;
  role: string;
  location: string;
  slots: number;
  note: string;
  verification: LinkVerificationReport;
}
