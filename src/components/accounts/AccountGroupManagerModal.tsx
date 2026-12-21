import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
} from '@dnd-kit/core';
import {
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    ArrowDown,
    ArrowUp,
    Check,
    ChevronLeft,
    Folder,
    FolderPlus,
    GripVertical,
    Loader2,
    Pencil,
    Search,
    Trash2,
    Users,
    X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Account } from '../../types/account';
import {
    findDuplicateGroupName,
    moveGroupInOrder,
    normalizeAccountGroupName,
    reorderGroupsInOrder,
    type AccountGroupOption,
} from '../../utils/accountGroups';
import { cn } from '../../utils/cn';

interface AccountGroupManagerModalProps {
    isOpen: boolean;
    groups: AccountGroupOption[];
    accounts: Account[];
    onClose: () => void;
    onCreate: (groupName: string, initialAccountIds: string[]) => Promise<void>;
    onRename: (oldGroup: string, newGroup: string) => Promise<void>;
    onDelete: (group: string) => Promise<void>;
    onUpdateMembers: (groupName: string, nextMemberIds: string[]) => Promise<void>;
    onReorderGroups?: (nextOrder: string[]) => void;
}

interface SortableGroupRowProps {
    group: AccountGroupOption;
    isFirst: boolean;
    isLast: boolean;
    canReorder: boolean;
    isDragDisabled: boolean;
    isEditing: boolean;
    isDeleting: boolean;
    isBusy: boolean;
    editingValue: string;
    renameMergeTarget: string | null;
    onEditingValueChange: (val: string) => void;
    onCommitRename: () => void;
    onCancelRename: () => void;
    onStartRename: () => void;
    onStartDelete: () => void;
    onCancelDelete: () => void;
    onConfirmDelete: () => void;
    onManageMembers: () => void;
    onMoveUp: () => void;
    onMoveDown: () => void;
}

function SortableGroupRow({
    group,
    isFirst,
    isLast,
    canReorder,
    isDragDisabled,
    isEditing,
    isDeleting,
    isBusy,
    editingValue,
    renameMergeTarget,
    onEditingValueChange,
    onCommitRename,
    onCancelRename,
    onStartRename,
    onStartDelete,
    onCancelDelete,
    onConfirmDelete,
    onManageMembers,
    onMoveUp,
    onMoveDown,
}: SortableGroupRowProps) {
    const { t } = useTranslation();
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: group.name, disabled: isDragDisabled });

    const style: React.CSSProperties = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.65 : 1,
        zIndex: isDragging ? 30 : 'auto',
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={cn(
                'rounded-xl border border-gray-200 dark:border-base-300 bg-white dark:bg-base-100 p-3 transition-shadow',
                isDragging && 'shadow-lg border-sky-300 dark:border-sky-700',
            )}
        >
            {isEditing ? (
                <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                        <input
                            autoFocus
                            value={editingValue}
                            onChange={event => onEditingValueChange(event.target.value)}
                            onKeyDown={event => {
                                if (event.key === 'Enter') onCommitRename();
                                if (event.key === 'Escape') {
                                    event.stopPropagation();
                                    onCancelRename();
                                }
                            }}
                            className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-sky-300 dark:border-sky-700 bg-white dark:bg-base-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                        <button
                            type="button"
                            onClick={onCommitRename}
                            disabled={isBusy}
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-sky-600 text-white hover:bg-sky-700 shadow-2xs transition-all active:scale-95 disabled:opacity-60"
                        >
                            {isBusy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                        </button>
                        <button
                            type="button"
                            onClick={onCancelRename}
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-gray-100 dark:bg-base-200 hover:bg-gray-200 dark:hover:bg-base-300 text-gray-500 dark:text-gray-300 transition-colors"
                        >
                            <X size={15} />
                        </button>
                    </div>
                    {renameMergeTarget && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400">
                            {t('accounts.groups.merge_hint', '已存在同名分组「{{target}}」，保存后将把成员合并到该分组。', {
                                target: renameMergeTarget,
                            })}
                        </p>
                    )}
                </div>
            ) : isDeleting ? (
                <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-rose-600 dark:text-rose-400">
                        {group.count > 0
                            ? t('accounts.groups.delete_confirm', '删除后，{{count}} 个账号将变为未分组。', { count: group.count })
                            : t('accounts.groups.delete_empty_confirm', '确定删除此空分组吗？')}
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={onCancelDelete}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-base-200 border border-gray-200 dark:border-base-300 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-base-300 transition-colors"
                        >
                            {t('common.cancel', '取消')}
                        </button>
                        <button
                            type="button"
                            onClick={onConfirmDelete}
                            disabled={isBusy}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 shadow-sm shadow-rose-600/20 transition-all active:scale-95 disabled:opacity-60"
                        >
                            {isBusy ? t('common.loading', '处理中') : t('common.delete', '删除')}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                        {canReorder && (
                            <button
                                type="button"
                                {...(!isDragDisabled ? attributes : {})}
                                {...(!isDragDisabled ? listeners : {})}
                                disabled={isDragDisabled}
                                className={cn(
                                    'w-6 h-6 rounded inline-flex items-center justify-center shrink-0 transition-colors',
                                    isDragDisabled
                                        ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
                                        : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-base-200 cursor-grab active:cursor-grabbing',
                                )}
                                title={t('accounts.groups.drag_to_reorder', '拖拽调整分组顺序')}
                                aria-label={t('accounts.groups.drag_to_reorder', '拖拽调整分组顺序')}
                            >
                                <GripVertical size={14} />
                            </button>
                        )}
                        <Folder size={15} className="text-sky-500 shrink-0" />
                        <span className="text-sm font-semibold truncate">{group.name}</span>
                        <span className="px-1.5 py-0.5 rounded-md bg-gray-100 dark:bg-base-200 text-[10px] text-gray-500 dark:text-gray-400">{group.count}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                        {canReorder && (
                            <>
                                <button
                                    type="button"
                                    onClick={onMoveUp}
                                    disabled={isFirst || isBusy}
                                    className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                    title={t('accounts.groups.move_up', '上移分组')}
                                    aria-label={t('accounts.groups.move_up', '上移分组')}
                                >
                                    <ArrowUp size={14} />
                                </button>
                                <button
                                    type="button"
                                    onClick={onMoveDown}
                                    disabled={isLast || isBusy}
                                    className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                    title={t('accounts.groups.move_down', '下移分组')}
                                    aria-label={t('accounts.groups.move_down', '下移分组')}
                                >
                                    <ArrowDown size={14} />
                                </button>
                            </>
                        )}
                        <button
                            type="button"
                            onClick={onManageMembers}
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 border border-transparent hover:border-indigo-200/70 dark:hover:border-indigo-800/50 transition-all active:scale-95"
                            title={t('accounts.groups.manage_members', '管理成员')}
                        >
                            <Users size={15} />
                        </button>
                        <button
                            type="button"
                            onClick={onStartRename}
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 border border-transparent hover:border-sky-200/70 dark:hover:border-sky-800/50 transition-all active:scale-95"
                            title={t('common.rename', '重命名')}
                        >
                            <Pencil size={15} />
                        </button>
                        <button
                            type="button"
                            onClick={onStartDelete}
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-transparent hover:border-rose-200/70 dark:hover:border-rose-800/50 transition-all active:scale-95"
                            title={t('common.delete', '删除')}
                        >
                            <Trash2 size={15} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function AccountGroupManagerModal({
    isOpen,
    groups,
    accounts,
    onClose,
    onCreate,
    onRename,
    onDelete,
    onUpdateMembers,
    onReorderGroups,
}: AccountGroupManagerModalProps) {
    const { t } = useTranslation();

    // Create group state
    const [newGroupName, setNewGroupName] = useState('');
    const [showMemberPickerOnCreate, setShowMemberPickerOnCreate] = useState(false);
    const [createAccountSearch, setCreateAccountSearch] = useState('');
    const [createOnlyUngrouped, setCreateOnlyUngrouped] = useState(false);
    const [createSelectedIds, setCreateSelectedIds] = useState<Set<string>>(new Set());
    const [isCreating, setIsCreating] = useState(false);

    // Rename / Delete / Member editor state
    const [editingGroup, setEditingGroup] = useState<string | null>(null);
    const [editingValue, setEditingValue] = useState('');
    const [deletingGroup, setDeletingGroup] = useState<string | null>(null);
    const [managingMembersGroup, setManagingMembersGroup] = useState<string | null>(null);
    const [memberSearch, setMemberSearch] = useState('');
    const [memberOnlyUngrouped, setMemberOnlyUngrouped] = useState(false);
    const [memberSelectedIds, setMemberSelectedIds] = useState<Set<string>>(new Set());
    const [busyGroup, setBusyGroup] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const isBusy = isCreating || busyGroup !== null;
    const groupSensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { distance: 6 },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    );
    const groupNames = useMemo(() => groups.map(group => group.name), [groups]);

    useEffect(() => {
        if (!isOpen) return;
        setNewGroupName('');
        setShowMemberPickerOnCreate(false);
        setCreateAccountSearch('');
        setCreateOnlyUngrouped(false);
        setCreateSelectedIds(new Set());
        setIsCreating(false);
        setEditingGroup(null);
        setEditingValue('');
        setDeletingGroup(null);
        setManagingMembersGroup(null);
        setMemberSearch('');
        setMemberOnlyUngrouped(false);
        setMemberSelectedIds(new Set());
        setBusyGroup(null);
        setError(null);
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || isBusy) return;
            if (managingMembersGroup) {
                setManagingMembersGroup(null);
                setError(null);
            } else if (editingGroup) {
                setEditingGroup(null);
                setError(null);
            } else {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, isBusy, managingMembersGroup, editingGroup, onClose]);

    const normalizedNewGroup = normalizeAccountGroupName(newGroupName) || '';
    const duplicateOnCreate = useMemo(
        () => findDuplicateGroupName(normalizedNewGroup, groups),
        [normalizedNewGroup, groups],
    );

    const renameMergeTarget = useMemo(() => {
        if (!editingGroup) return null;
        return findDuplicateGroupName(editingValue, groups, editingGroup);
    }, [editingGroup, editingValue, groups]);

    const filteredAccountsForCreate = useMemo(() => {
        const q = createAccountSearch.trim().toLowerCase();
        return accounts.filter(acc => {
            if (createOnlyUngrouped && acc.account_group?.trim()) return false;
            if (!q) return true;
            return (
                (acc.email || '').toLowerCase().includes(q) ||
                (acc.name || '').toLowerCase().includes(q) ||
                (acc.custom_label || '').toLowerCase().includes(q) ||
                (acc.account_group || '').toLowerCase().includes(q)
            );
        });
    }, [accounts, createAccountSearch, createOnlyUngrouped]);

    const filteredAccountsForMembers = useMemo(() => {
        const q = memberSearch.trim().toLowerCase();
        return accounts.filter(acc => {
            if (memberOnlyUngrouped && acc.account_group?.trim()) return false;
            if (!q) return true;
            return (
                (acc.email || '').toLowerCase().includes(q) ||
                (acc.name || '').toLowerCase().includes(q) ||
                (acc.custom_label || '').toLowerCase().includes(q) ||
                (acc.account_group || '').toLowerCase().includes(q)
            );
        });
    }, [accounts, memberSearch, memberOnlyUngrouped]);

    if (!isOpen) return null;

    const handleCreateGroup = async () => {
        if (!normalizedNewGroup) {
            setError(t('accounts.groups.name_required', '请输入分组名称'));
            return;
        }
        if (normalizedNewGroup.length > 30) {
            setError(t('accounts.groups.name_too_long', '分组名称不能超过 30 个字符'));
            return;
        }
        if (duplicateOnCreate) {
            setError(
                t('accounts.groups.duplicate_exists', '分组「{{group}}」已存在，请直接管理该分组或更换名称', {
                    group: duplicateOnCreate,
                }),
            );
            return;
        }
        try {
            setIsCreating(true);
            setError(null);
            await onCreate(normalizedNewGroup, Array.from(createSelectedIds));
            setNewGroupName('');
            setCreateSelectedIds(new Set());
            setCreateAccountSearch('');
            setShowMemberPickerOnCreate(false);
        } catch (err: any) {
            setError(err?.message || String(err));
        } finally {
            setIsCreating(false);
        }
    };

    const rename = async (oldGroup: string) => {
        const nextGroup = normalizeAccountGroupName(editingValue) || '';
        if (!nextGroup) {
            setError(t('accounts.groups.name_required', '请输入分组名称'));
            return;
        }
        if (nextGroup === oldGroup) {
            setEditingGroup(null);
            return;
        }
        if (nextGroup.length > 30) {
            setError(t('accounts.groups.name_too_long', '分组名称不能超过 30 个字符'));
            return;
        }
        try {
            setBusyGroup(oldGroup);
            setError(null);
            await onRename(oldGroup, nextGroup);
            setEditingGroup(null);
        } catch (err: any) {
            setError(err?.message || String(err));
        } finally {
            setBusyGroup(null);
        }
    };

    const remove = async (group: string) => {
        try {
            setBusyGroup(group);
            setError(null);
            await onDelete(group);
            setDeletingGroup(null);
        } catch (err: any) {
            setError(err?.message || String(err));
        } finally {
            setBusyGroup(null);
        }
    };

    const openMembersEditor = (groupName: string) => {
        const currentMembers = new Set(
            accounts
                .filter(acc => acc.account_group?.trim() === groupName)
                .map(acc => acc.id),
        );
        setMemberSelectedIds(currentMembers);
        setMemberSearch('');
        setMemberOnlyUngrouped(false);
        setManagingMembersGroup(groupName);
        setEditingGroup(null);
        setDeletingGroup(null);
        setError(null);
    };

    const selectVisibleIds = (
        setter: React.Dispatch<React.SetStateAction<Set<string>>>,
        visibleAccounts: Account[],
    ) => {
        setter(prev => {
            const next = new Set(prev);
            for (const acc of visibleAccounts) {
                next.add(acc.id);
            }
            return next;
        });
    };

    const clearVisibleIds = (
        setter: React.Dispatch<React.SetStateAction<Set<string>>>,
        visibleAccounts: Account[],
    ) => {
        const visibleSet = new Set(visibleAccounts.map(acc => acc.id));
        setter(prev => {
            const next = new Set<string>();
            for (const id of prev) {
                if (!visibleSet.has(id)) {
                    next.add(id);
                }
            }
            return next;
        });
    };

    const handleGroupDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id || !onReorderGroups) return;
        const nextOrder = reorderGroupsInOrder(groupNames, String(active.id), String(over.id));
        onReorderGroups(nextOrder);
    };

    const saveMembers = async () => {
        if (!managingMembersGroup) return;
        try {
            setBusyGroup(managingMembersGroup);
            setError(null);
            await onUpdateMembers(managingMembersGroup, Array.from(memberSelectedIds));
            setManagingMembersGroup(null);
        } catch (err: any) {
            setError(err?.message || String(err));
        } finally {
            setBusyGroup(null);
        }
    };

    const toggleIdInSet = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) => {
        setter(prev => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    return createPortal(
        <div role="dialog" aria-modal="true" className="modal modal-open z-[150]">
            <div className="modal-box w-11/12 max-w-lg bg-white dark:bg-base-100 rounded-2xl shadow-2xl p-0 overflow-hidden border border-gray-100 dark:border-base-200">
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-base-200 bg-gray-50/60 dark:bg-base-200/40">
                    <div className="flex items-center gap-3 min-w-0">
                        {managingMembersGroup ? (
                            <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                    setManagingMembersGroup(null);
                                    setError(null);
                                }}
                                className="w-8 h-8 -ml-1 rounded-xl inline-flex items-center justify-center hover:bg-gray-200/70 dark:hover:bg-base-300 text-gray-600 dark:text-gray-300 transition-colors disabled:opacity-50"
                                title={t('common.back', '返回')}
                            >
                                <ChevronLeft size={18} />
                            </button>
                        ) : (
                            <div className="p-2 rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
                                <Folder size={18} />
                            </div>
                        )}
                        <div className="min-w-0">
                            <h3 className="font-bold text-base text-gray-900 dark:text-base-content truncate">
                                {managingMembersGroup
                                    ? t('accounts.groups.members_title', '管理分组成员：{{group}}', { group: managingMembersGroup })
                                    : t('accounts.groups.manager_title', '管理账号分组')}
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                {managingMembersGroup
                                    ? t('accounts.groups.members_desc', '勾选账号加入此分组，取消勾选将移出分组（已选 {{count}} 个）', { count: memberSelectedIds.size })
                                    : t('accounts.groups.manager_desc_full', '新建分组、分配成员、调整组别顺序、重命名或删除分组')}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isBusy}
                        className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-200/70 dark:hover:bg-base-300 transition-colors disabled:opacity-50"
                        aria-label={t('common.close', '关闭')}
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="p-5 max-h-[65vh] overflow-y-auto space-y-4">
                    {managingMembersGroup ? (
                        <div className="space-y-3">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                                <input
                                    type="text"
                                    value={memberSearch}
                                    onChange={e => setMemberSearch(e.target.value)}
                                    placeholder={t('accounts.search_placeholder', '搜索邮箱、名称、分组或标签...')}
                                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-gray-200 dark:border-base-300 bg-white dark:bg-base-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                                />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <button
                                    type="button"
                                    onClick={() => setMemberOnlyUngrouped(prev => !prev)}
                                    className={cn(
                                        'px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors',
                                        memberOnlyUngrouped
                                            ? 'border-sky-400 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                                            : 'border-gray-200 dark:border-base-300 bg-white dark:bg-base-200 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-base-300',
                                    )}
                                >
                                    {t('accounts.groups.only_ungrouped', '仅未分组')}
                                </button>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        disabled={filteredAccountsForMembers.length === 0}
                                        onClick={() => selectVisibleIds(setMemberSelectedIds, filteredAccountsForMembers)}
                                        className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-gray-200 dark:border-base-300 bg-white dark:bg-base-200 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 transition-colors disabled:opacity-40"
                                    >
                                        {t('accounts.groups.select_visible', '全选当前 ({{count}})', {
                                            count: filteredAccountsForMembers.length,
                                        })}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={filteredAccountsForMembers.length === 0}
                                        onClick={() => clearVisibleIds(setMemberSelectedIds, filteredAccountsForMembers)}
                                        className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-gray-200 dark:border-base-300 bg-white dark:bg-base-200 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-base-300 transition-colors disabled:opacity-40"
                                    >
                                        {t('accounts.groups.clear_visible', '取消当前')}
                                    </button>
                                </div>
                            </div>
                            <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 dark:divide-base-200 rounded-xl border border-gray-200 dark:border-base-300">
                                {filteredAccountsForMembers.length === 0 ? (
                                    <div className="py-8 text-center text-xs text-gray-400">
                                        {t('accounts.empty.title', '暂无匹配账号')}
                                    </div>
                                ) : (
                                    filteredAccountsForMembers.map(acc => {
                                        const checked = memberSelectedIds.has(acc.id);
                                        const otherGroup = acc.account_group?.trim();
                                        const isInOtherGroup = Boolean(otherGroup && otherGroup !== managingMembersGroup);
                                        return (
                                            <button
                                                key={acc.id}
                                                type="button"
                                                onClick={() => toggleIdInSet(setMemberSelectedIds, acc.id)}
                                                className={cn(
                                                    'w-full flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors',
                                                    checked
                                                        ? 'bg-sky-50/70 dark:bg-sky-950/30'
                                                        : 'hover:bg-gray-50 dark:hover:bg-base-200/60',
                                                )}
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <span
                                                        className={cn(
                                                            'w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors',
                                                            checked
                                                                ? 'bg-sky-600 border-sky-600 text-white'
                                                                : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-base-100',
                                                        )}
                                                    >
                                                        {checked && <Check className="w-3 h-3" strokeWidth={2.75} />}
                                                    </span>
                                                    <span className="text-xs font-medium text-gray-800 dark:text-gray-200 truncate">
                                                        {acc.email}
                                                    </span>
                                                </div>
                                                {isInOtherGroup && (
                                                    <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-base-200 text-gray-500 dark:text-gray-400 max-w-[110px] truncate" title={otherGroup}>
                                                        {otherGroup}
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* 新建分组区 */}
                            <div className="p-3.5 rounded-xl border border-sky-200/70 dark:border-sky-800/40 bg-sky-50/40 dark:bg-sky-950/15 space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                                        <FolderPlus size={14} className="text-sky-600 dark:text-sky-400" />
                                        <span>{t('accounts.groups.new_group', '新建分组')}</span>
                                    </label>
                                    {accounts.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setShowMemberPickerOnCreate(prev => !prev)}
                                            className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white dark:bg-base-100 border border-sky-200/80 dark:border-sky-800/60 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/50 transition-colors inline-flex items-center gap-1 shadow-2xs"
                                        >
                                            {showMemberPickerOnCreate
                                                ? t('accounts.groups.hide_member_picker', '收起账号选择')
                                                : t('accounts.groups.pick_members_optional', '同时勾选账号 ({{count}})', { count: createSelectedIds.size })}
                                        </button>
                                    )}
                                </div>

                                <div className="flex items-center gap-2">
                                    <div className="relative flex-1 min-w-0">
                                        <input
                                            type="text"
                                            value={newGroupName}
                                            onChange={event => {
                                                setNewGroupName(event.target.value);
                                                setError(null);
                                            }}
                                            onKeyDown={event => {
                                                if (event.key === 'Enter' && !isCreating && normalizedNewGroup) {
                                                    void handleCreateGroup();
                                                }
                                            }}
                                            placeholder={t('accounts.groups.placeholder', '输入新分组名称')}
                                            className="w-full pl-3 pr-11 py-2 rounded-lg border border-gray-200 dark:border-base-300 bg-white dark:bg-base-100 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                                        />
                                        <span className={cn(
                                            'absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px]',
                                            normalizedNewGroup.length > 30 ? 'text-rose-500 font-bold' : 'text-gray-400',
                                        )}>
                                            {normalizedNewGroup.length}/30
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => void handleCreateGroup()}
                                        disabled={isCreating || !normalizedNewGroup || normalizedNewGroup.length > 30 || Boolean(duplicateOnCreate)}
                                        className="h-9 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-sm shadow-sky-600/20 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap transition-all active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
                                    >
                                        {isCreating ? <Loader2 size={14} className="animate-spin" /> : <FolderPlus size={14} />}
                                        <span>{t('accounts.groups.create_btn', '创建')}</span>
                                    </button>
                                </div>

                                {duplicateOnCreate && (
                                    <p className="text-[11px] text-amber-600 dark:text-amber-400">
                                        {t('accounts.groups.duplicate_exists', '分组「{{group}}」已存在，请直接管理该分组或更换名称', {
                                            group: duplicateOnCreate,
                                        })}
                                    </p>
                                )}

                                {showMemberPickerOnCreate && accounts.length > 0 && (
                                    <div className="pt-1 space-y-2">
                                        <div className="relative">
                                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                                            <input
                                                type="text"
                                                value={createAccountSearch}
                                                onChange={e => setCreateAccountSearch(e.target.value)}
                                                placeholder={t('accounts.search_placeholder', '搜索邮箱、名称、分组或标签...')}
                                                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-gray-200 dark:border-base-300 bg-white dark:bg-base-100 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                                            />
                                        </div>
                                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => setCreateOnlyUngrouped(prev => !prev)}
                                                className={cn(
                                                    'px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors',
                                                    createOnlyUngrouped
                                                        ? 'border-sky-400 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                                                        : 'border-gray-200 dark:border-base-300 bg-white dark:bg-base-100 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-base-200',
                                                )}
                                            >
                                                {t('accounts.groups.only_ungrouped', '仅未分组')}
                                            </button>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={filteredAccountsForCreate.length === 0}
                                                    onClick={() => selectVisibleIds(setCreateSelectedIds, filteredAccountsForCreate)}
                                                    className="px-2 py-1 rounded-lg text-[11px] font-medium border border-gray-200 dark:border-base-300 bg-white dark:bg-base-100 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 transition-colors disabled:opacity-40"
                                                >
                                                    {t('accounts.groups.select_visible', '全选当前 ({{count}})', {
                                                        count: filteredAccountsForCreate.length,
                                                    })}
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={filteredAccountsForCreate.length === 0}
                                                    onClick={() => clearVisibleIds(setCreateSelectedIds, filteredAccountsForCreate)}
                                                    className="px-2 py-1 rounded-lg text-[11px] font-medium border border-gray-200 dark:border-base-300 bg-white dark:bg-base-100 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-base-200 transition-colors disabled:opacity-40"
                                                >
                                                    {t('accounts.groups.clear_visible', '取消当前')}
                                                </button>
                                            </div>
                                        </div>
                                        <div className="max-h-40 overflow-y-auto divide-y divide-gray-100 dark:divide-base-200 rounded-lg border border-gray-200 dark:border-base-300 bg-white dark:bg-base-100">
                                            {filteredAccountsForCreate.length === 0 ? (
                                                <div className="py-5 text-center text-[11px] text-gray-400">
                                                    {t('accounts.empty.title', '暂无匹配账号')}
                                                </div>
                                            ) : (
                                                filteredAccountsForCreate.map(acc => {
                                                const checked = createSelectedIds.has(acc.id);
                                                return (
                                                    <button
                                                        key={acc.id}
                                                        type="button"
                                                        onClick={() => toggleIdInSet(setCreateSelectedIds, acc.id)}
                                                        className={cn(
                                                            'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors',
                                                            checked ? 'bg-sky-50/70 dark:bg-sky-950/30' : 'hover:bg-gray-50 dark:hover:bg-base-200/60',
                                                        )}
                                                    >
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <span
                                                                className={cn(
                                                                    'w-3.5 h-3.5 rounded flex items-center justify-center border shrink-0',
                                                                    checked
                                                                        ? 'bg-sky-600 border-sky-600 text-white'
                                                                        : 'border-gray-300 dark:border-gray-600',
                                                                )}
                                                            >
                                                                {checked && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                                                            </span>
                                                            <span className="text-[11px] font-medium text-gray-800 dark:text-gray-200 truncate">
                                                                {acc.email}
                                                            </span>
                                                        </div>
                                                        {acc.account_group && (
                                                            <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-base-200 text-gray-500 dark:text-gray-400 max-w-[90px] truncate">
                                                                {acc.account_group}
                                                            </span>
                                                        )}
                                                    </button>
                                                );
                                                })
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* 现有分组列表 */}
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                                        {t('accounts.groups.existing_groups', '现有分组')}
                                    </span>
                                    <div className="flex items-center gap-2">
                                        {Boolean(onReorderGroups) && groups.length > 1 && (
                                            <span className="text-[11px] text-gray-400">
                                                {t('accounts.groups.reorder_hint', '可拖拽或使用箭头调整顺序')}
                                            </span>
                                        )}
                                        <span className="text-[11px] text-gray-400">{groups.length}</span>
                                    </div>
                                </div>

                                {groups.length === 0 ? (
                                    <div className="py-8 text-center text-xs text-gray-400 border border-dashed border-gray-200 dark:border-base-300 rounded-xl">
                                        {t('accounts.groups.empty_hint', '暂无分组，可在上方直接输入名称创建新分组')}
                                    </div>
                                ) : (
                                    <DndContext
                                        sensors={groupSensors}
                                        collisionDetection={closestCenter}
                                        onDragEnd={handleGroupDragEnd}
                                    >
                                        <SortableContext items={groupNames} strategy={verticalListSortingStrategy}>
                                            <div className="space-y-2">
                                                {groups.map((group, index) => (
                                                    <SortableGroupRow
                                                        key={group.name}
                                                        group={group}
                                                        isFirst={index === 0}
                                                        isLast={index === groups.length - 1}
                                                        canReorder={Boolean(onReorderGroups) && groups.length > 1}
                                                        isDragDisabled={!onReorderGroups || groups.length <= 1 || isBusy || editingGroup !== null || deletingGroup !== null}
                                                        isEditing={editingGroup === group.name}
                                                        isDeleting={deletingGroup === group.name}
                                                        isBusy={busyGroup === group.name}
                                                        editingValue={editingValue}
                                                        renameMergeTarget={renameMergeTarget}
                                                        onEditingValueChange={(val) => {
                                                            setEditingValue(val);
                                                            setError(null);
                                                        }}
                                                        onCommitRename={() => void rename(group.name)}
                                                        onCancelRename={() => setEditingGroup(null)}
                                                        onStartRename={() => {
                                                            setEditingGroup(group.name);
                                                            setEditingValue(group.name);
                                                            setDeletingGroup(null);
                                                        }}
                                                        onStartDelete={() => {
                                                            setDeletingGroup(group.name);
                                                            setEditingGroup(null);
                                                        }}
                                                        onCancelDelete={() => setDeletingGroup(null)}
                                                        onConfirmDelete={() => void remove(group.name)}
                                                        onManageMembers={() => openMembersEditor(group.name)}
                                                        onMoveUp={() => onReorderGroups?.(moveGroupInOrder(groupNames, group.name, 'up'))}
                                                        onMoveDown={() => onReorderGroups?.(moveGroupInOrder(groupNames, group.name, 'down'))}
                                                    />
                                                ))}
                                            </div>
                                        </SortableContext>
                                    </DndContext>
                                )}
                            </div>
                        </>
                    )}
                    {error && <p className="text-xs text-rose-500">{error}</p>}
                </div>

                <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-gray-100 dark:border-base-200 bg-gray-50/60 dark:bg-base-200/30">
                    {managingMembersGroup ? (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    setManagingMembersGroup(null);
                                    setError(null);
                                }}
                                disabled={isBusy}
                                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-base-200 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-base-300 hover:bg-gray-100 dark:hover:bg-base-300 shadow-2xs transition-all active:scale-[0.98] disabled:opacity-50"
                            >
                                {t('common.cancel', '取消')}
                            </button>
                            <button
                                type="button"
                                onClick={() => void saveMembers()}
                                disabled={isBusy}
                                className="px-5 py-2 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white shadow-sm shadow-sky-600/20 inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] disabled:opacity-50"
                            >
                                {busyGroup === managingMembersGroup ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                                {t('common.save', '保存')}
                            </button>
                        </>
                    ) : (
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isBusy}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-base-200 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-base-300 hover:bg-gray-100 dark:hover:bg-base-300 shadow-2xs transition-all active:scale-[0.98] disabled:opacity-50"
                        >
                            {t('common.close', '关闭')}
                        </button>
                    )}
                </div>
            </div>
            <div
                className="modal-backdrop bg-black/50 backdrop-blur-sm"
                onClick={() => {
                    if (!isBusy) onClose();
                }}
            />
        </div>,
        document.body,
    );
}
