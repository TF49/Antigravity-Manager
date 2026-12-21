import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Folder, FolderPlus, Loader2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../utils/cn';
import type { AccountGroupOption } from '../../utils/accountGroups';

export type { AccountGroupOption };

interface AccountGroupEditorModalProps {
    isOpen: boolean;
    accountCount: number;
    currentGroup?: string | null;
    groups: AccountGroupOption[];
    onClose: () => void;
    onSave: (group: string | null) => Promise<void>;
}

export default function AccountGroupEditorModal({
    isOpen,
    accountCount,
    currentGroup,
    groups,
    onClose,
    onSave,
}: AccountGroupEditorModalProps) {
    const { t } = useTranslation();
    const [selectedGroup, setSelectedGroup] = useState<string | null | undefined>(undefined);
    const [newGroup, setNewGroup] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        setSelectedGroup(currentGroup);
        setNewGroup('');
        setError(null);
        setIsSaving(false);
    }, [isOpen, currentGroup]);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !isSaving) {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, isSaving, onClose]);

    const normalizedNewGroup = newGroup.trim();
    const duplicateGroup = useMemo(
        () => groups.find(group => group.name.toLocaleLowerCase() === normalizedNewGroup.toLocaleLowerCase()),
        [groups, normalizedNewGroup],
    );
    const isNewDuplicate = Boolean(normalizedNewGroup && duplicateGroup);
    const effectiveGroup = normalizedNewGroup ? (duplicateGroup?.name || normalizedNewGroup) : selectedGroup;
    const isMixedInitial = accountCount > 1 && currentGroup === undefined;
    const isUnchanged = effectiveGroup !== undefined && !isMixedInitial && effectiveGroup === currentGroup && !normalizedNewGroup;

    if (!isOpen) return null;

    const handleSave = async () => {
        if (effectiveGroup === undefined) {
            setError(t('accounts.groups.choose_group', '请选择一个分组或明确选择“未分组”'));
            return;
        }
        if (normalizedNewGroup.length > 30) {
            setError(t('accounts.groups.name_too_long', '分组名称不能超过 30 个字符'));
            return;
        }
        try {
            setIsSaving(true);
            setError(null);
            await onSave(effectiveGroup || null);
            onClose();
        } catch (err: any) {
            setError(err?.message || String(err) || t('accounts.groups.save_failed', '保存分组失败'));
        } finally {
            setIsSaving(false);
        }
    };

    return createPortal(
        <div role="dialog" aria-modal="true" className="modal modal-open z-[150]">
            <div className="modal-box w-11/12 max-w-lg bg-white dark:bg-base-100 rounded-2xl shadow-2xl p-0 overflow-hidden border border-gray-100 dark:border-base-200">
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-base-200 bg-gray-50/60 dark:bg-base-200/40">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
                            <Folder size={18} />
                        </div>
                        <div className="min-w-0">
                            <h3 className="font-bold text-base text-gray-900 dark:text-base-content">
                                {t('accounts.groups.assign_title', '设置账号分组')}
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                {t('accounts.groups.selected_count', '将同时更新 {{count}} 个账号', { count: accountCount })}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSaving}
                        className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-200/70 dark:hover:bg-base-300 transition-colors disabled:opacity-50"
                        aria-label={t('common.close', '关闭')}
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="p-5 space-y-5 max-h-[65vh] overflow-y-auto">
                    {isMixedInitial && effectiveGroup === undefined && (
                        <div className="px-3 py-2 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 text-xs text-amber-800 dark:text-amber-300">
                            {t('accounts.groups.mixed_hint', '所选账号当前分属不同分组，请点选下方目标分组、输入新分组名称，或选择“未分组”。')}
                        </div>
                    )}

                    <div>
                        <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                            {t('accounts.groups.new_group', '新建分组')}
                        </label>
                        <div className="relative mt-2">
                            <FolderPlus className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                value={newGroup}
                                onChange={(event) => {
                                    setNewGroup(event.target.value);
                                    setError(null);
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' && !isSaving && effectiveGroup !== undefined && !isUnchanged) {
                                        void handleSave();
                                    }
                                }}
                                placeholder={t('accounts.groups.placeholder', '输入新分组名称')}
                                className="w-full pl-9 pr-12 py-2.5 rounded-xl border border-gray-200 dark:border-base-300 bg-white dark:bg-base-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                            />
                            <span className={cn(
                                'absolute right-3 top-1/2 -translate-y-1/2 text-[10px]',
                                normalizedNewGroup.length > 30 ? 'text-rose-500 font-bold' : 'text-gray-400',
                            )}>
                                {normalizedNewGroup.length}/30
                            </span>
                        </div>
                        {isNewDuplicate && (
                            <p className="mt-1.5 text-[11px] text-sky-600 dark:text-sky-400">
                                {t('accounts.groups.existing_hint', '已有同名分组，将直接移入该分组')}
                            </p>
                        )}
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                                {t('accounts.groups.existing_groups', '现有分组')}
                            </span>
                            <span className="text-[11px] text-gray-400">{groups.length}</span>
                        </div>
                        <div className="space-y-1.5">
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedGroup(null);
                                    setNewGroup('');
                                    setError(null);
                                }}
                                className={cn(
                                    'w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition-colors',
                                    effectiveGroup === null
                                        ? 'border-sky-400 bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300'
                                        : 'border-gray-200 dark:border-base-300 hover:bg-gray-50 dark:hover:bg-base-200',
                                )}
                            >
                                <span className="text-sm font-medium">{t('accounts.groups.ungrouped', '未分组')}</span>
                                {effectiveGroup === null && <Check size={16} />}
                            </button>

                            {groups.map(group => {
                                const selected = effectiveGroup?.toLocaleLowerCase() === group.name.toLocaleLowerCase();
                                return (
                                    <button
                                        key={group.name}
                                        type="button"
                                        onClick={() => {
                                            setSelectedGroup(group.name);
                                            setNewGroup('');
                                            setError(null);
                                        }}
                                        className={cn(
                                            'w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition-colors',
                                            selected
                                                ? 'border-sky-400 bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300'
                                                : 'border-gray-200 dark:border-base-300 hover:bg-gray-50 dark:hover:bg-base-200',
                                        )}
                                    >
                                        <span className="flex items-center gap-2 min-w-0">
                                            <Folder size={15} className="shrink-0" />
                                            <span className="text-sm font-medium truncate">{group.name}</span>
                                        </span>
                                        <span className="flex items-center gap-2 shrink-0">
                                            <span className="text-[11px] text-gray-400">{group.count}</span>
                                            {selected && <Check size={16} />}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {error && <p className="text-xs text-rose-500">{error}</p>}
                </div>

                <div className="flex justify-end gap-2 px-5 py-4 border-t border-gray-100 dark:border-base-200 bg-gray-50/60 dark:bg-base-200/30">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSaving}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-base-200 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-base-300 hover:bg-gray-100 dark:hover:bg-base-300 shadow-2xs transition-all active:scale-[0.98] disabled:opacity-50"
                    >
                        {t('common.cancel', '取消')}
                    </button>
                    <button
                        type="button"
                        onClick={() => void handleSave()}
                        disabled={isSaving || effectiveGroup === undefined || isUnchanged}
                        className="px-5 py-2 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white shadow-sm shadow-sky-600/20 inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                        {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                        {t('common.save', '保存')}
                    </button>
                </div>
            </div>
            <div
                className="modal-backdrop bg-black/50 backdrop-blur-sm"
                onClick={() => {
                    if (!isSaving) onClose();
                }}
            />
        </div>,
        document.body,
    );
}
