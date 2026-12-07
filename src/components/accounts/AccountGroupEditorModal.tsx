import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Folder, FolderPlus, Loader2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../utils/cn';

export interface AccountGroupOption {
    name: string;
    count: number;
}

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

    const normalizedNewGroup = newGroup.trim();
    const duplicateGroup = useMemo(
        () => groups.find(group => group.name.toLocaleLowerCase() === normalizedNewGroup.toLocaleLowerCase()),
        [groups, normalizedNewGroup],
    );
    const isNewDuplicate = Boolean(normalizedNewGroup && duplicateGroup);
    const effectiveGroup = normalizedNewGroup ? (duplicateGroup?.name || normalizedNewGroup) : selectedGroup;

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
        <div className="modal modal-open z-[150] bg-black/50 backdrop-blur-sm">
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
                    <button type="button" onClick={onClose} disabled={isSaving} className="btn btn-sm btn-circle btn-ghost">
                        <X size={18} />
                    </button>
                </div>

                <div className="p-5 space-y-5 max-h-[65vh] overflow-y-auto">
                    <div>
                        <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                            {t('accounts.groups.new_group', '新建分组')}
                        </label>
                        <div className="relative mt-2">
                            <FolderPlus className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                value={newGroup}
                                maxLength={30}
                                onChange={(event) => {
                                    setNewGroup(event.target.value);
                                    setError(null);
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' && !isSaving) void handleSave();
                                }}
                                placeholder={t('accounts.groups.placeholder', '输入新分组名称')}
                                className="w-full pl-9 pr-12 py-2.5 rounded-xl border border-gray-200 dark:border-base-300 bg-white dark:bg-base-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-gray-400">
                                {newGroup.length}/30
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
                    <button type="button" onClick={onClose} disabled={isSaving} className="btn btn-sm btn-ghost">
                        {t('common.cancel', '取消')}
                    </button>
                    <button type="button" onClick={() => void handleSave()} disabled={isSaving || effectiveGroup === undefined} className="btn btn-sm bg-sky-600 hover:bg-sky-700 text-white border-none">
                        {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                        {t('common.save', '保存')}
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
}
