import dotenv from 'dotenv';
dotenv.config();

import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface VerificationCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

interface VerificationResult {
  verified: boolean;
  verificationStatus: 'verified_ats' | 'verified_company' | 'reachable' | 'flagged';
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

interface AtsEntry {
  name: string;
  suffixes: string[];
  pathHint?: string;
}

const KNOWN_ATS_REGISTRY: AtsEntry[] = [
  { name: 'Greenhouse', suffixes: ['greenhouse.io'] },
  { name: 'Lever', suffixes: ['lever.co'] },
  { name: 'Ashby', suffixes: ['ashbyhq.com'] },
  { name: 'Workday', suffixes: ['myworkdayjobs.com', 'myworkdaysite.com'] },
  { name: 'SmartRecruiters', suffixes: ['smartrecruiters.com'] },
  { name: 'Rippling', suffixes: ['ats.rippling.com', 'rippling.com'] },
  { name: 'iCIMS', suffixes: ['icims.com'] },
  { name: 'BambooHR', suffixes: ['bamboohr.com'] },
  { name: 'Workable', suffixes: ['apply.workable.com', 'workable.com'] },
  { name: 'Jobvite', suffixes: ['jobvite.com'] },
  { name: 'Breezy HR', suffixes: ['breezy.hr'] },
  { name: 'Recruitee', suffixes: ['recruitee.com'] },
  { name: 'Teamtailor', suffixes: ['teamtailor.com'] },
  { name: 'Gem', suffixes: ['jobs.gem.com'] },
  { name: 'Dover', suffixes: ['app.dover.com'] },
  { name: 'Wellfound', suffixes: ['wellfound.com'] },
  { name: 'Taleo', suffixes: ['taleo.net'] },
  { name: 'SuccessFactors', suffixes: ['successfactors.com', 'successfactors.eu'] },
  { name: 'LinkedIn Jobs', suffixes: ['linkedin.com'], pathHint: '/jobs' },
];

const BLOCKED_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'ow.ly',
  'rebrand.ly',
  'cutt.ly',
  'is.gd',
  'shorturl.at',
  'rb.gy',
  'goo.gl',
  'tiny.cc',
  'buff.ly',
  'lnkd.in',
]);

const SUSPICIOUS_TLDS = ['.zip', '.mov', '.tk', '.ml', '.ga', '.cf', '.gq'];

const CAREER_PATH_HINTS = [
  'job',
  'career',
  'role',
  'opening',
  'position',
  'apply',
  'referral',
  'refer',
  'posting',
  'requisition',
  'gh_src',
  'lever',
  'ashby',
];

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe80:')) return true;
    if (normalized.startsWith('ff')) return true;
    if (normalized.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(normalized.slice('::ffff:'.length));
    }
    return false;
  }
  return true;
}

function hostMatchesSuffix(host: string, suffix: string): boolean {
  return host === suffix || host.endsWith(`.${suffix}`);
}

function detectAts(parsed: URL): AtsEntry | null {
  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname.toLowerCase();
  for (const entry of KNOWN_ATS_REGISTRY) {
    const matched = entry.suffixes.some((suffix) => hostMatchesSuffix(host, suffix));
    if (!matched) continue;
    if (entry.pathHint && !pathname.startsWith(entry.pathHint)) continue;
    return entry;
  }
  return null;
}

function extractCompanyTokens(company: string): string[] {
  const cleaned = company
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|corp|corporation|co|technologies|technology|labs|ai|software|group|hq|the)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  const parts = cleaned.split(/\s+/).filter((p) => p.length >= 2);
  const compact = company.toLowerCase().replace(/[^a-z0-9]/g, '');
  const tokens = new Set<string>(parts);
  if (compact.length >= 3) tokens.add(compact);
  return Array.from(tokens);
}

function checkCompanyMatch(parsed: URL, company: string, atsMatched: boolean): { matched: boolean; detail: string } {
  const tokens = extractCompanyTokens(company);
  if (tokens.length === 0) {
    return { matched: false, detail: 'Enter a company name to cross-check the domain.' };
  }
  const host = parsed.hostname.toLowerCase();
  const pathAndQuery = `${parsed.pathname} ${parsed.search}`.toLowerCase();

  const hostHit = tokens.find((token) => host.includes(token));
  if (hostHit) {
    return {
      matched: true,
      detail: `Hostname "${host}" matches "${company}".`,
    };
  }

  if (atsMatched) {
    const pathHit = tokens.find((token) => pathAndQuery.includes(token));
    if (pathHit) {
      return {
        matched: true,
        detail: `ATS job path matches "${company}".`,
      };
    }
  }

  return {
    matched: false,
    detail: `URL does not clearly reference "${company}" — double-check before posting.`,
  };
}

async function assertPublicHostname(hostname: string): Promise<{ ok: boolean; reason?: string }> {
  const lower = hostname.toLowerCase();
  if (
    !lower ||
    lower === 'localhost' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    net.isIP(lower) !== 0
  ) {
    return { ok: false, reason: 'Private, local, or raw IP addresses are not permitted.' };
  }

  try {
    const addresses = await dns.lookup(lower, { all: true, verbatim: true });
    if (addresses.length === 0) {
      return { ok: false, reason: `Domain "${lower}" could not be resolved.` };
    }
    for (const addr of addresses) {
      if (isPrivateOrReservedIp(addr.address)) {
        return { ok: false, reason: `Domain "${lower}" resolves to a restricted network address.` };
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: `Domain "${lower}" could not be resolved via DNS.` };
  }
}

async function checkReachabilityWithSafeRedirects(
  startUrl: URL,
  isKnownAts: boolean,
): Promise<{ reachable: boolean | null; status: number | null; finalUrl: string; detail: string }> {
  let current = startUrl;
  const maxHops = 3;

  for (let hop = 0; hop <= maxHops; hop++) {
    const hostCheck = await assertPublicHostname(current.hostname);
    if (!hostCheck.ok) {
      return {
        reachable: false,
        status: null,
        finalUrl: current.toString(),
        detail: hostCheck.reason ?? 'Blocked unsafe redirect target.',
      };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    let response: globalThis.Response;

    try {
      response = await fetch(current.toString(), {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'RelayLinkVerifier/1.0 (+https://relay.link)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
      });

      if (response.status === 405 || response.status === 403 || response.status === 400) {
        clearTimeout(timeout);
        const getController = new AbortController();
        const getTimeout = setTimeout(() => getController.abort(), 4500);
        try {
          response = await fetch(current.toString(), {
            method: 'GET',
            redirect: 'manual',
            signal: getController.signal,
            headers: {
              'User-Agent': 'RelayLinkVerifier/1.0 (+https://relay.link)',
              Range: 'bytes=0-0',
              Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            },
          });
          // Cancel body immediately to avoid downloading remote payloads
          await response.body?.cancel().catch(() => {});
        } finally {
          clearTimeout(getTimeout);
        }
      }
    } catch {
      clearTimeout(timeout);
      if (isKnownAts) {
        return {
          reachable: null,
          status: null,
          finalUrl: current.toString(),
          detail: 'Host timed out to automated probes, but uses a recognized ATS domain.',
        };
      }
      return {
        reachable: false,
        status: null,
        finalUrl: current.toString(),
        detail: 'Could not reach this URL within 4.5 seconds.',
      };
    } finally {
      clearTimeout(timeout);
    }

    const status = response.status;
    if ([301, 302, 303, 307, 308].includes(status)) {
      const location = response.headers.get('location');
      if (!location) {
        return {
          reachable: true,
          status,
          finalUrl: current.toString(),
          detail: `Returned HTTP ${status} redirect.`,
        };
      }
      let nextUrl: URL;
      try {
        nextUrl = new URL(location, current);
      } catch {
        return {
          reachable: false,
          status,
          finalUrl: current.toString(),
          detail: 'Redirect pointed to a malformed URL.',
        };
      }
      if (nextUrl.protocol !== 'https:') {
        return {
          reachable: false,
          status,
          finalUrl: nextUrl.toString(),
          detail: 'Redirect downgraded to a non-HTTPS URL.',
        };
      }
      if (BLOCKED_SHORTENERS.has(nextUrl.hostname.toLowerCase())) {
        return {
          reachable: false,
          status,
          finalUrl: nextUrl.toString(),
          detail: 'Redirect passed through a blocked URL shortener.',
        };
      }
      current = nextUrl;
      continue;
    }

    if (status >= 200 && status < 400) {
      return {
        reachable: true,
        status,
        finalUrl: current.toString(),
        detail: `Live link responded with HTTP ${status}.`,
      };
    }

    if (status === 404 || status === 410) {
      return {
        reachable: false,
        status,
        finalUrl: current.toString(),
        detail: `Job page appears closed or missing (HTTP ${status}).`,
      };
    }

    if (isKnownAts && (status === 401 || status === 403 || status === 429)) {
      return {
        reachable: null,
        status,
        finalUrl: current.toString(),
        detail: `ATS host responded HTTP ${status} (bot protection active on official domain).`,
      };
    }

    return {
      reachable: false,
      status,
      finalUrl: current.toString(),
      detail: `Unexpected HTTP ${status} response from server.`,
    };
  }

  return {
    reachable: false,
    status: null,
    finalUrl: current.toString(),
    detail: 'Too many redirects while checking this link.',
  };
}

async function verifyReferralUrl(rawUrl: string, rawCompany: string): Promise<VerificationResult> {
  const checkedAt = new Date().toISOString();
  const trimmedUrl = rawUrl.trim();
  const company = rawCompany.trim();
  const checks: VerificationCheck[] = [];

  if (!trimmedUrl || trimmedUrl.length > 600) {
    return {
      verified: false,
      verificationStatus: 'flagged',
      verificationLabel: 'Invalid URL',
      atsName: 'Unknown',
      hostname: '',
      httpsValid: false,
      atsMatched: false,
      companyMatched: false,
      reachable: false,
      httpStatus: null,
      finalUrl: '',
      checks: [
        {
          id: 'https',
          label: 'Valid HTTPS URL',
          passed: false,
          detail: 'Please provide a full https:// referral link under 600 characters.',
        },
      ],
      checkedAt,
      rejectionReason: 'Please provide a valid HTTPS referral URL under 600 characters.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmedUrl);
  } catch {
    return {
      verified: false,
      verificationStatus: 'flagged',
      verificationLabel: 'Invalid URL',
      atsName: 'Unknown',
      hostname: '',
      httpsValid: false,
      atsMatched: false,
      companyMatched: false,
      reachable: false,
      httpStatus: null,
      finalUrl: '',
      checks: [
        {
          id: 'https',
          label: 'Valid HTTPS URL',
          passed: false,
          detail: 'URL could not be parsed. Include https:// at the start.',
        },
      ],
      checkedAt,
      rejectionReason: 'URL format is invalid. Include https:// at the start.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  const httpsValid =
    parsed.protocol === 'https:' &&
    !parsed.username &&
    !parsed.password &&
    (!parsed.port || parsed.port === '443');

  checks.push({
    id: 'https',
    label: 'Secure HTTPS URL',
    passed: httpsValid,
    detail: httpsValid
      ? `Encrypted HTTPS link on ${hostname}.`
      : 'Only clean https:// URLs without embedded credentials or custom ports are allowed.',
  });

  if (!httpsValid) {
    return {
      verified: false,
      verificationStatus: 'flagged',
      verificationLabel: 'Insecure URL',
      atsName: 'Unknown',
      hostname,
      httpsValid: false,
      atsMatched: false,
      companyMatched: false,
      reachable: false,
      httpStatus: null,
      finalUrl: trimmedUrl,
      checks,
      checkedAt,
      rejectionReason: 'Only standard https:// referral links are accepted.',
    };
  }

  const isShortener = BLOCKED_SHORTENERS.has(hostname);
  const hasSuspiciousTld = SUSPICIOUS_TLDS.some((tld) => hostname.endsWith(tld));
  const domainReputationOk = !isShortener && !hasSuspiciousTld;

  checks.push({
    id: 'reputation',
    label: 'No shorteners or high-risk TLDs',
    passed: domainReputationOk,
    detail: isShortener
      ? `Blocked URL shortener "${hostname}". Paste the direct company or ATS link.`
      : hasSuspiciousTld
        ? `Domain "${hostname}" uses a high-risk TLD.`
        : 'Direct destination hostname with standard TLD.',
  });

  if (!domainReputationOk) {
    return {
      verified: false,
      verificationStatus: 'flagged',
      verificationLabel: 'Blocked Domain',
      atsName: 'Blocked',
      hostname,
      httpsValid: true,
      atsMatched: false,
      companyMatched: false,
      reachable: false,
      httpStatus: null,
      finalUrl: trimmedUrl,
      checks,
      checkedAt,
      rejectionReason: isShortener
        ? 'URL shorteners hide the real destination. Paste the direct job or ATS link.'
        : 'This domain uses a high-risk TLD and cannot be verified.',
    };
  }

  const dnsCheck = await assertPublicHostname(hostname);
  checks.push({
    id: 'dns',
    label: 'Public domain resolves cleanly',
    passed: dnsCheck.ok,
    detail: dnsCheck.ok ? `${hostname} resolved to a public IP.` : dnsCheck.reason ?? 'DNS lookup failed.',
  });

  if (!dnsCheck.ok) {
    return {
      verified: false,
      verificationStatus: 'flagged',
      verificationLabel: 'Unreachable Domain',
      atsName: 'Unknown',
      hostname,
      httpsValid: true,
      atsMatched: false,
      companyMatched: false,
      reachable: false,
      httpStatus: null,
      finalUrl: trimmedUrl,
      checks,
      checkedAt,
      rejectionReason: dnsCheck.reason ?? 'Domain could not be resolved.',
    };
  }

  const atsEntry = detectAts(parsed);
  const reachability = await checkReachabilityWithSafeRedirects(parsed, Boolean(atsEntry));

  let effectiveParsed = parsed;
  try {
    effectiveParsed = new URL(reachability.finalUrl);
  } catch {
    effectiveParsed = parsed;
  }

  const finalAtsEntry = detectAts(effectiveParsed) ?? atsEntry;
  const atsMatched = Boolean(finalAtsEntry);
  const atsName = finalAtsEntry?.name ?? 'Company Portal';
  const companyCheck = checkCompanyMatch(effectiveParsed, company, atsMatched);

  const lowerPath = `${effectiveParsed.hostname}${effectiveParsed.pathname}${effectiveParsed.search}`.toLowerCase();
  const hasCareerHint = CAREER_PATH_HINTS.some((hint) => lowerPath.includes(hint));

  checks.push({
    id: 'ats',
    label: 'Recognized ATS or career page',
    passed: atsMatched || hasCareerHint,
    detail: atsMatched
      ? `Matches official ${atsName} applicant tracking system.`
      : hasCareerHint
        ? 'URL path looks like a careers or referral page.'
        : 'Not a recognized ATS host — verify the URL points straight to the job application.',
  });

  checks.push({
    id: 'company',
    label: 'Matches hiring company',
    passed: companyCheck.matched,
    detail: companyCheck.detail,
  });

  checks.push({
    id: 'reachability',
    label: 'Live link responds',
    passed: reachability.reachable !== false,
    detail: reachability.detail,
  });

  // Determine overall legitimacy tier
  if (reachability.reachable === false && (reachability.status === 404 || reachability.status === 410)) {
    return {
      verified: false,
      verificationStatus: 'flagged',
      verificationLabel: 'Expired Link',
      atsName,
      hostname: effectiveParsed.hostname.toLowerCase(),
      httpsValid: true,
      atsMatched,
      companyMatched: companyCheck.matched,
      reachable: false,
      httpStatus: reachability.status,
      finalUrl: reachability.finalUrl,
      checks,
      checkedAt,
      rejectionReason: `This job link returned HTTP ${reachability.status} and looks expired or removed.`,
    };
  }

  if (atsMatched && reachability.reachable !== false) {
    return {
      verified: true,
      verificationStatus: 'verified_ats',
      verificationLabel: `Verified ${atsName}`,
      atsName,
      hostname: effectiveParsed.hostname.toLowerCase(),
      httpsValid: true,
      atsMatched: true,
      companyMatched: companyCheck.matched,
      reachable: reachability.reachable,
      httpStatus: reachability.status,
      finalUrl: reachability.finalUrl,
      checks,
      checkedAt,
    };
  }

  if (companyCheck.matched && reachability.reachable === true) {
    return {
      verified: true,
      verificationStatus: 'verified_company',
      verificationLabel: 'Verified Domain',
      atsName,
      hostname: effectiveParsed.hostname.toLowerCase(),
      httpsValid: true,
      atsMatched: false,
      companyMatched: true,
      reachable: true,
      httpStatus: reachability.status,
      finalUrl: reachability.finalUrl,
      checks,
      checkedAt,
    };
  }

  if (reachability.reachable === true && hasCareerHint) {
    return {
      verified: true,
      verificationStatus: 'reachable',
      verificationLabel: 'Verified Live Link',
      atsName,
      hostname: effectiveParsed.hostname.toLowerCase(),
      httpsValid: true,
      atsMatched: false,
      companyMatched: companyCheck.matched,
      reachable: true,
      httpStatus: reachability.status,
      finalUrl: reachability.finalUrl,
      checks,
      checkedAt,
    };
  }

  return {
    verified: false,
    verificationStatus: 'flagged',
    verificationLabel: 'Needs Review',
    atsName,
    hostname: effectiveParsed.hostname.toLowerCase(),
    httpsValid: true,
    atsMatched,
    companyMatched: companyCheck.matched,
    reachable: reachability.reachable,
    httpStatus: reachability.status,
    finalUrl: reachability.finalUrl,
    checks,
    checkedAt,
    rejectionReason:
      'We could not confirm this link belongs to a legitimate company careers page or official ATS.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/verify-link', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    const rawCompany = typeof req.body?.company === 'string' ? req.body.company : '';

    if (!rawUrl.trim()) {
      res.status(400).json({ error: 'Referral URL is required.' });
      return;
    }

    try {
      const result = await verifyReferralUrl(rawUrl, rawCompany);
      res.status(200).json(result);
    } catch {
      res.status(500).json({ error: 'Unable to verify referral link right now. Please try again.' });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Relay server running on http://localhost:${PORT}`);
  });
}

startServer();
