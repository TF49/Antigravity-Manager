import { type Account, getAccountTier } from '../types/account';
import { getGroupQuotaSummaries } from './quotaDisplay';

export type QuotaSortMetric =
    | 'gemini_5h'
    | 'gemini_weekly'
    | 'claude_5h'
    | 'claude_weekly'
    | 'argon_weekly'
    | 'reset_time';

export type AccountSortKey = 'quota' | 'last_used' | null;
export type SortDirection = 'asc' | 'desc' | null;

export interface AccountSortState {
    key: AccountSortKey;
    direction: SortDirection;
    quotaMetric: QuotaSortMetric;
}

const VALID_METRICS: readonly QuotaSortMetric[] = [
    'gemini_5h',
    'gemini_weekly',
    'claude_5h',
    'claude_weekly',
    'argon_weekly',
    'reset_time',
];

export function isValidQuotaSortMetric(val: unknown): val is QuotaSortMetric {
    return typeof val === 'string' && (VALID_METRICS as readonly string[]).includes(val);
}

export function extractAccountResetTime(account: Account): number | null {
    let earliestTime: number | null = null;

    const groups = account.quota?.quota_groups || [];
    for (const group of groups) {
        for (const bucket of group.buckets || []) {
            if (bucket.reset_time) {
                const t = new Date(bucket.reset_time).getTime();
                if (!isNaN(t) && (earliestTime === null || t < earliestTime)) {
                    earliestTime = t;
                }
            }
        }
    }

    const models = account.quota?.models || [];
    for (const model of models) {
        if (model.reset_time) {
            const t = new Date(model.reset_time).getTime();
            if (!isNaN(t) && (earliestTime === null || t < earliestTime)) {
                earliestTime = t;
            }
        }
    }

    return earliestTime;
}

function defaultDirectionFor(key: 'quota' | 'last_used', metric: QuotaSortMetric): 'asc' | 'desc' {
    if (key === 'quota' && metric === 'reset_time') {
        return 'asc';
    }
    return key === 'quota' ? 'desc' : 'asc';
}

export function nextSortStateOnToggle(
    prev: AccountSortState,
    targetKey: 'quota' | 'last_used'
): AccountSortState {
    const firstDir = defaultDirectionFor(targetKey, prev.quotaMetric);
    const secondDir = firstDir === 'desc' ? 'asc' : 'desc';

    if (prev.key !== targetKey) {
        return { ...prev, key: targetKey, direction: firstDir };
    }
    if (prev.direction === firstDir) {
        return { ...prev, key: targetKey, direction: secondDir };
    }
    return { ...prev, key: null, direction: null };
}

export function nextSortStateOnMetricChange(
    prev: AccountSortState,
    metric: QuotaSortMetric
): AccountSortState {
    const wasPercentageMetric = prev.quotaMetric !== 'reset_time';
    const isPercentageMetric = metric !== 'reset_time';
    const preserveDirection =
        prev.key === 'quota' &&
        prev.direction !== null &&
        wasPercentageMetric === isPercentageMetric;

    return {
        key: 'quota',
        direction: preserveDirection ? prev.direction : defaultDirectionFor('quota', metric),
        quotaMetric: metric,
    };
}

export function hasAnyDedicatedArgonQuota(accounts: Account[]): boolean {
    return accounts.some((account) => {
        const summaries = getGroupQuotaSummaries(
            account.quota?.quota_groups,
            account.quota?.models,
            getAccountTier(account)
        );
        return summaries.some((g) => g.key === 'argon');
    });
}

interface SortScalar {
    primary: number | null;
    tieResetMs: number | null;
}

function parseResetMs(resetTime?: string): number | null {
    if (!resetTime) return null;
    const ms = Date.parse(resetTime);
    return Number.isFinite(ms) ? ms : null;
}

function extractQuotaSortValue(account: Account, metric: QuotaSortMetric): SortScalar {
    if (metric === 'reset_time') {
        const resetMs = extractAccountResetTime(account);
        return { primary: resetMs, tieResetMs: resetMs };
    }

    const summaries = getGroupQuotaSummaries(
        account.quota?.quota_groups,
        account.quota?.models,
        getAccountTier(account)
    );

    const groupKey =
        metric === 'argon_weekly'
            ? 'argon'
            : metric.startsWith('claude')
              ? 'claude'
              : 'gemini';
    const group = summaries.find((g) => g.key === groupKey);
    const bucket = metric.endsWith('_weekly') ? group?.weekly : group?.fiveHour;

    return {
        primary: typeof bucket?.percentage === 'number' ? bucket.percentage : null,
        tieResetMs: parseResetMs(bucket?.resetTime),
    };
}

export interface AccountGroupSortOptions {
    sortByGroup?: boolean;
    groupOrder?: string[];
}

function buildGroupRankMap(groupOrder: string[]): Map<string, number> {
    const rankMap = new Map<string, number>();
    let rank = 0;
    for (const rawName of groupOrder) {
        const key = rawName.trim().toLocaleLowerCase();
        if (!key || rankMap.has(key)) continue;
        rankMap.set(key, rank);
        rank += 1;
    }
    return rankMap;
}

export function sortAccounts(
    accounts: Account[],
    state: AccountSortState,
    groupOptions?: AccountGroupSortOptions,
): Account[] {
    const sortByGroup = Boolean(groupOptions?.sortByGroup);
    const hasMetricSort = state.key !== null && state.direction !== null;

    if (!sortByGroup && !hasMetricSort) {
        return accounts;
    }

    const dirFactor = state.direction === 'asc' ? 1 : -1;
    const isQuotaSort = state.key === 'quota';
    const metric = state.quotaMetric;
    const groupRankMap = sortByGroup ? buildGroupRankMap(groupOptions?.groupOrder || []) : null;
    const unlistedGroupRank = groupRankMap ? groupRankMap.size : 0;

    // Precompute sort scalars once per account before sorting to avoid repeated summary work.
    const keyed = accounts.map((account, idx) => {
        const val: SortScalar = hasMetricSort
            ? isQuotaSort
                ? extractQuotaSortValue(account, metric)
                : { primary: account.last_used || 0, tieResetMs: null }
            : { primary: null, tieResetMs: null };
        const groupName = account.account_group?.trim() || '';
        const groupKey = groupName ? groupName.toLocaleLowerCase() : '';
        const groupRank = !groupRankMap
            ? 0
            : !groupKey
              ? Number.POSITIVE_INFINITY
              : (groupRankMap.get(groupKey) ?? unlistedGroupRank);
        return { account, idx, val, groupName, groupKey, groupRank };
    });

    keyed.sort((a, b) => {
        if (sortByGroup) {
            if (a.groupRank !== b.groupRank) {
                return a.groupRank - b.groupRank;
            }
            if (a.groupKey !== b.groupKey) {
                // Both groups are outside explicit groupOrder; keep deterministic alphabetical order.
                const cmp = a.groupName.localeCompare(b.groupName);
                if (cmp !== 0) return cmp;
            }
        }

        if (!hasMetricSort) {
            return a.idx - b.idx;
        }

        const aVal = a.val.primary;
        const bVal = b.val.primary;

        if (aVal === null && bVal === null) return a.idx - b.idx;
        if (aVal === null) return 1;
        if (bVal === null) return -1;

        if (aVal !== bVal) {
            return dirFactor * (aVal - bVal);
        }

        if (isQuotaSort && metric !== 'reset_time') {
            const aReset = a.val.tieResetMs;
            const bReset = b.val.tieResetMs;
            if (aReset !== null && bReset !== null && aReset !== bReset) {
                return aReset - bReset;
            }
        }

        return a.idx - b.idx;
    });

    return keyed.map((entry) => entry.account);
}
