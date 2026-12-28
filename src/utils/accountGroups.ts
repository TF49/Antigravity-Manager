import type { Account } from '../types/account';

export interface AccountGroupOption {
    name: string;
    count: number;
}

const CUSTOM_GROUPS_STORAGE_KEY = 'accounts_custom_groups';
const GROUP_ORDER_STORAGE_KEY = 'accounts_group_order';

export function normalizeAccountGroupName(raw?: string | null): string | null {
    const trimmed = raw?.trim();
    return trimmed ? trimmed : null;
}

function normalizeGroupNameList(items: unknown): string[] {
    if (!Array.isArray(items)) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of items) {
        if (typeof item !== 'string') continue;
        const normalized = normalizeAccountGroupName(item);
        if (!normalized || normalized.length > 30) continue;
        const key = normalized.toLocaleLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        result.push(normalized);
    }
    return result;
}

function loadStoredGroupList(storageKey: string): string[] {
    try {
        if (typeof localStorage === 'undefined') return [];
        const raw = localStorage.getItem(storageKey);
        if (!raw) return [];
        return normalizeGroupNameList(JSON.parse(raw));
    } catch {
        return [];
    }
}

function saveStoredGroupList(storageKey: string, groups: string[]): void {
    try {
        if (typeof localStorage === 'undefined') return;
        localStorage.setItem(storageKey, JSON.stringify(normalizeGroupNameList(groups)));
    } catch {
        // Ignore storage write errors (e.g. private mode / quota)
    }
}

export function loadCustomEmptyGroups(): string[] {
    return loadStoredGroupList(CUSTOM_GROUPS_STORAGE_KEY);
}

export function saveCustomEmptyGroups(groups: string[]): void {
    saveStoredGroupList(CUSTOM_GROUPS_STORAGE_KEY, groups);
}

export function normalizeGroupOrder(order: unknown): string[] {
    return normalizeGroupNameList(order);
}

export function areGroupOrdersEqual(left: string[], right: string[]): boolean {
    if (left.length !== right.length) return false;
    for (let i = 0; i < left.length; i += 1) {
        if (left[i] !== right[i]) return false;
    }
    return true;
}

export function loadGroupOrder(): string[] {
    return loadStoredGroupList(GROUP_ORDER_STORAGE_KEY);
}

export function saveGroupOrder(order: string[]): void {
    saveStoredGroupList(GROUP_ORDER_STORAGE_KEY, order);
}

export function appendGroupToOrder(order: string[], groupName: string): string[] {
    const normalized = normalizeAccountGroupName(groupName);
    const cleaned = normalizeGroupNameList(order);
    if (!normalized || normalized.length > 30) return cleaned;
    const key = normalized.toLocaleLowerCase();
    if (cleaned.some(item => item.toLocaleLowerCase() === key)) {
        return cleaned;
    }
    return [...cleaned, normalized];
}

export function renameGroupInOrder(order: string[], oldGroup: string, newGroup: string): string[] {
    const oldNorm = normalizeAccountGroupName(oldGroup);
    const newNorm = normalizeAccountGroupName(newGroup);
    if (!oldNorm || !newNorm) return normalizeGroupNameList(order);
    const oldKey = oldNorm.toLocaleLowerCase();
    const mapped = normalizeGroupNameList(order).map(item =>
        item.toLocaleLowerCase() === oldKey ? newNorm : item,
    );
    return normalizeGroupNameList(mapped);
}

export function removeGroupInOrder(order: string[], groupName: string): string[] {
    const norm = normalizeAccountGroupName(groupName);
    if (!norm) return normalizeGroupNameList(order);
    const key = norm.toLocaleLowerCase();
    return normalizeGroupNameList(order).filter(item => item.toLocaleLowerCase() !== key);
}

export function moveGroupInOrder(
    orderedNames: string[],
    groupName: string,
    direction: 'up' | 'down',
): string[] {
    const cleaned = normalizeGroupNameList(orderedNames);
    const key = groupName.trim().toLocaleLowerCase();
    const index = cleaned.findIndex(name => name.toLocaleLowerCase() === key);
    if (index === -1) return cleaned;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= cleaned.length) {
        return cleaned;
    }

    const next = [...cleaned];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    return next;
}

export function reorderGroupsInOrder(
    orderedNames: string[],
    fromName: string,
    toName: string,
): string[] {
    const cleaned = normalizeGroupNameList(orderedNames);
    const fromKey = fromName.trim().toLocaleLowerCase();
    const toKey = toName.trim().toLocaleLowerCase();
    const fromIndex = cleaned.findIndex(name => name.toLocaleLowerCase() === fromKey);
    const toIndex = cleaned.findIndex(name => name.toLocaleLowerCase() === toKey);
    if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) {
        return cleaned;
    }

    const next = [...cleaned];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    return next;
}

export function buildAccountGroupOptions(
    accounts: Pick<Account, 'account_group'>[],
    customEmptyGroups: string[] = [],
    groupOrder: string[] = [],
): AccountGroupOption[] {
    const counts = new Map<string, number>();

    for (const account of accounts) {
        const group = normalizeAccountGroupName(account.account_group);
        if (group) {
            counts.set(group, (counts.get(group) || 0) + 1);
        }
    }

    for (const emptyGroup of customEmptyGroups) {
        const normalized = normalizeAccountGroupName(emptyGroup);
        if (!normalized) continue;
        const alreadyExists = Array.from(counts.keys()).some(
            existing => existing.toLocaleLowerCase() === normalized.toLocaleLowerCase()
        );
        if (!alreadyExists) {
            counts.set(normalized, 0);
        }
    }

    const canonicalByLower = new Map<string, string>();
    for (const name of counts.keys()) {
        canonicalByLower.set(name.toLocaleLowerCase(), name);
    }

    const ordered: AccountGroupOption[] = [];
    const emitted = new Set<string>();

    for (const orderedName of normalizeGroupNameList(groupOrder)) {
        const key = orderedName.toLocaleLowerCase();
        const canonical = canonicalByLower.get(key);
        if (!canonical || emitted.has(key)) continue;
        emitted.add(key);
        ordered.push({ name: canonical, count: counts.get(canonical) ?? 0 });
    }

    const remaining = Array.from(counts.entries())
        .filter(([name]) => !emitted.has(name.toLocaleLowerCase()))
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => a.name.localeCompare(b.name));

    return [...ordered, ...remaining];
}

export function resolveGroupFilterFallback(
    groupFilterValue: string,
    groupOptions: AccountGroupOption[]
): string {
    if (!groupFilterValue.startsWith('group:')) {
        return groupFilterValue;
    }
    let decoded = '';
    try {
        decoded = decodeURIComponent(groupFilterValue.slice(6));
    } catch {
        return 'all';
    }
    const exists = groupOptions.some(group => group.name === decoded);
    return exists ? groupFilterValue : 'all';
}

export function findDuplicateGroupName(
    candidate: string,
    existingGroups: AccountGroupOption[],
    excludeGroup?: string
): string | null {
    const normalized = normalizeAccountGroupName(candidate);
    if (!normalized) return null;
    const targetLower = normalized.toLocaleLowerCase();
    const excludeLower = excludeGroup ? excludeGroup.trim().toLocaleLowerCase() : null;
    const match = existingGroups.find(group => {
        const groupLower = group.name.toLocaleLowerCase();
        if (excludeLower && groupLower === excludeLower) return false;
        return groupLower === targetLower;
    });
    return match ? match.name : null;
}
