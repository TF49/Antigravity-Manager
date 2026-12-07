import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Folder, Loader2, Pencil, Trash2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AccountGroupOption } from './AccountGroupEditorModal';

interface AccountGroupManagerModalProps {
    isOpen: boolean;
    groups: AccountGroupOption[];
    onClose: () => void;
    onRename: (oldGroup: string, newGroup: string) => Promise<void>;
    onDelete: (group: string) => Promise<void>;
}

export default function AccountGroupManagerModal({
    isOpen,
    groups,
    onClose,
    onRename,
    onDelete,
}: AccountGroupManagerModalProps) {
    const { t } = useTranslation();
    const [editingGroup, setEditingGroup] = useState<string | null>(null);
    const [editingValue, setEditingValue] = useState('');
    const [deletingGroup, setDeletingGroup] = useState<string | null>(null);
    const [busyGroup, setBusyGroup] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        setEditingGroup(null);
        setEditingValue('');
        setDeletingGroup(null);
        setBusyGroup(null);
        setError(null);
    }, [isOpen]);

    if (!isOpen) return null;

    const rename = async (oldGroup: string) => {
        const nextGroup = editingValue.trim();
        if (!nextGroup || nextGroup === oldGroup) {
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

    return createPortal(
        <div className="modal modal-open z-[150] bg-black/50 backdrop-blur-sm">
            <div className="modal-box w-11/12 max-w-lg bg-white dark:bg-base-100 rounded-2xl shadow-2xl p-0 overflow-hidden border border-gray-100 dark:border-base-200">
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-base-200 bg-gray-50/60 dark:bg-base-200/40">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
                            <Folder size={18} />
                        </div>
                        <div>
                            <h3 className="font-bold text-base text-gray-900 dark:text-base-content">
                                {t('accounts.groups.manager_title', '管理账号分组')}
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                {t('accounts.groups.manager_desc', '重命名或删除现有分组')}
                            </p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="btn btn-sm btn-circle btn-ghost">
                        <X size={18} />
                    </button>
                </div>

                <div className="p-5 max-h-[65vh] overflow-y-auto">
                    {groups.length === 0 ? (
                        <div className="py-10 text-center text-sm text-gray-400">
                            {t('accounts.groups.empty', '暂无分组，请先为账号设置分组')}
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {groups.map(group => (
                                <div key={group.name} className="rounded-xl border border-gray-200 dark:border-base-300 bg-white dark:bg-base-100 p-3">
                                    {editingGroup === group.name ? (
                                        <div className="flex items-center gap-2">
                                            <input
                                                autoFocus
                                                value={editingValue}
                                                maxLength={30}
                                                onChange={event => setEditingValue(event.target.value)}
                                                onKeyDown={event => {
                                                    if (event.key === 'Enter') void rename(group.name);
                                                    if (event.key === 'Escape') setEditingGroup(null);
                                                }}
                                                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-sky-300 dark:border-sky-700 bg-white dark:bg-base-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                                            />
                                            <button type="button" onClick={() => void rename(group.name)} disabled={busyGroup === group.name} className="p-2 rounded-lg bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-60">
                                                {busyGroup === group.name ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                                            </button>
                                            <button type="button" onClick={() => setEditingGroup(null)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-base-200 text-gray-500">
                                                <X size={15} />
                                            </button>
                                        </div>
                                    ) : deletingGroup === group.name ? (
                                        <div className="flex items-center justify-between gap-3">
                                            <p className="text-xs text-rose-600 dark:text-rose-400">
                                                {t('accounts.groups.delete_confirm', '删除后，{{count}} 个账号将变为未分组。', { count: group.count })}
                                            </p>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <button type="button" onClick={() => setDeletingGroup(null)} className="px-2.5 py-1.5 rounded-lg text-xs hover:bg-gray-100 dark:hover:bg-base-200">
                                                    {t('common.cancel', '取消')}
                                                </button>
                                                <button type="button" onClick={() => void remove(group.name)} disabled={busyGroup === group.name} className="px-2.5 py-1.5 rounded-lg text-xs bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60">
                                                    {busyGroup === group.name ? t('common.loading', '处理中') : t('common.delete', '删除')}
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <Folder size={15} className="text-sky-500 shrink-0" />
                                                <span className="text-sm font-semibold truncate">{group.name}</span>
                                                <span className="px-1.5 py-0.5 rounded-md bg-gray-100 dark:bg-base-200 text-[10px] text-gray-500 dark:text-gray-400">{group.count}</span>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setEditingGroup(group.name);
                                                        setEditingValue(group.name);
                                                        setDeletingGroup(null);
                                                    }}
                                                    className="p-2 rounded-lg text-gray-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/30"
                                                    title={t('common.rename', '重命名')}
                                                >
                                                    <Pencil size={15} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setDeletingGroup(group.name);
                                                        setEditingGroup(null);
                                                    }}
                                                    className="p-2 rounded-lg text-gray-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                                    title={t('common.delete', '删除')}
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                    {error && <p className="mt-3 text-xs text-rose-500">{error}</p>}
                </div>
            </div>
        </div>,
        document.body,
    );
}
