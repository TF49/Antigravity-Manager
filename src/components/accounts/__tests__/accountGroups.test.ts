/**
 * Unit tests for account group option building, filter fallback, and duplicate/merge checks.
 * Run: npx tsx src/components/accounts/__tests__/accountGroups.test.ts
 */
import {
    appendGroupToOrder,
    areGroupOrdersEqual,
    buildAccountGroupOptions,
    findDuplicateGroupName,
    moveGroupInOrder,
    normalizeAccountGroupName,
    removeGroupInOrder,
    renameGroupInOrder,
    reorderGroupsInOrder,
    resolveGroupFilterFallback,
} from '../../../utils/accountGroups';

let passed = 0;
let failed = 0;

function test(description: string, fn: () => void): void {
    try {
        fn();
        passed += 1;
        console.log(`  ok  ${description}`);
    } catch (err) {
        failed += 1;
        console.error(`  FAIL  ${description}`);
        console.error(err);
    }
}

function assertEqual<T>(actual: T, expected: T): void {
    if (actual !== expected) {
        throw new Error(`expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
}

function assertDeepEqual(actual: unknown, expected: unknown): void {
    const left = JSON.stringify(actual);
    const right = JSON.stringify(expected);
    if (left !== right) {
        throw new Error(`expected ${right}, got ${left}`);
    }
}

test('normalizes whitespace and empty group names to null', () => {
    assertEqual(normalizeAccountGroupName(undefined), null);
    assertEqual(normalizeAccountGroupName(null), null);
    assertEqual(normalizeAccountGroupName('   '), null);
    assertEqual(normalizeAccountGroupName('  主力组  '), '主力组');
});

test('merges account-derived groups with custom empty groups without case-insensitive duplicates', () => {
    const accounts = [
        { account_group: 'Alpha' },
        { account_group: '  Alpha  ' },
        { account_group: undefined },
        { account_group: 'Beta' },
    ];
    const customEmpty = ['alpha', 'Gamma', '  '];

    const options = buildAccountGroupOptions(accounts, customEmpty);
    assertDeepEqual(options, [
        { name: 'Alpha', count: 2 },
        { name: 'Beta', count: 1 },
        { name: 'Gamma', count: 0 },
    ]);
});

test('falls back group filter to all when filtered group no longer exists', () => {
    const options = [
        { name: 'Alpha', count: 2 },
        { name: 'Gamma', count: 0 },
    ];

    assertEqual(resolveGroupFilterFallback('all', options), 'all');
    assertEqual(resolveGroupFilterFallback('ungrouped', options), 'ungrouped');
    assertEqual(resolveGroupFilterFallback('group:Alpha', options), 'group:Alpha');
    assertEqual(resolveGroupFilterFallback('group:Gamma', options), 'group:Gamma');
    assertEqual(resolveGroupFilterFallback('group:Deleted', options), 'all');
    assertEqual(resolveGroupFilterFallback('group:%E0%A4%A', options), 'all');
});

test('detects case-insensitive duplicate group names and excludes self during rename', () => {
    const options = [
        { name: 'Work', count: 3 },
        { name: 'Personal', count: 1 },
    ];

    assertEqual(findDuplicateGroupName('work', options), 'Work');
    assertEqual(findDuplicateGroupName('work', options, 'Work'), null);
    assertEqual(findDuplicateGroupName('personal', options, 'Work'), 'Personal');
    assertEqual(findDuplicateGroupName('NewGroup', options, 'Work'), null);
});

test('orders groups by explicit groupOrder first and appends remaining alphabetically', () => {
    const accounts = [
        { account_group: 'Alpha' },
        { account_group: 'Zeta' },
        { account_group: 'Main' },
    ];
    const options = buildAccountGroupOptions(accounts, ['EmptyB', 'EmptyA'], ['main', 'EmptyB']);
    assertDeepEqual(options, [
        { name: 'Main', count: 1 },
        { name: 'EmptyB', count: 0 },
        { name: 'Alpha', count: 1 },
        { name: 'EmptyA', count: 0 },
        { name: 'Zeta', count: 1 },
    ]);
});

test('supports append, rename, remove, move, and drag reorder on group order list', () => {
    let order = ['Primary', 'Backup', 'Test'];
    order = appendGroupToOrder(order, '  primary  ');
    assertDeepEqual(order, ['Primary', 'Backup', 'Test']);

    order = appendGroupToOrder(order, 'Extra');
    assertDeepEqual(order, ['Primary', 'Backup', 'Test', 'Extra']);

    order = moveGroupInOrder(order, 'Extra', 'up');
    assertDeepEqual(order, ['Primary', 'Backup', 'Extra', 'Test']);
    assertDeepEqual(moveGroupInOrder(order, 'Primary', 'up'), ['Primary', 'Backup', 'Extra', 'Test']);

    order = reorderGroupsInOrder(order, 'Test', 'Primary');
    assertDeepEqual(order, ['Test', 'Primary', 'Backup', 'Extra']);

    order = renameGroupInOrder(order, 'Primary', 'Core');
    assertDeepEqual(order, ['Test', 'Core', 'Backup', 'Extra']);

    order = removeGroupInOrder(order, 'backup');
    assertDeepEqual(order, ['Test', 'Core', 'Extra']);
});

test('compares group order lists by value instead of array reference', () => {
    assertEqual(areGroupOrdersEqual([], []), true);
    assertEqual(areGroupOrdersEqual(['自用'], ['自用']), true);
    assertEqual(areGroupOrdersEqual(['自用', '工作'], ['工作', '自用']), false);
    assertEqual(areGroupOrdersEqual(['自用'], ['自用', '工作']), false);
    assertEqual(areGroupOrdersEqual(['Work'], ['work']), false);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) {
    throw new Error(`${failed} test(s) failed`);
}
