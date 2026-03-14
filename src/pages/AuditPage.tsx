import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../store/db';
import { formatDate, roleLabel } from '../utils/helpers';
import { ClipboardList, Search } from 'lucide-react';
import { useState } from 'react';

export default function AuditPage() {
  const [search, setSearch] = useState('');
  const logs = useLiveQuery(() => db.auditLogs.orderBy('timestamp').reverse().limit(200).toArray());

  const actionLabel = (action: string) => {
    const map: Record<string, string> = {
      create: '作成',
      edit: '修正',
      approve: '確定',
      reject: '差戻し',
      reprocess: '再処理',
    };
    return map[action] || action;
  };

  const actionColor = (action: string) => {
    const map: Record<string, string> = {
      create: 'bg-blue-100 text-blue-700',
      edit: 'bg-yellow-100 text-yellow-700',
      approve: 'bg-green-100 text-green-700',
      reject: 'bg-red-100 text-red-700',
      reprocess: 'bg-purple-100 text-purple-700',
    };
    return map[action] || 'bg-gray-100 text-gray-700';
  };

  const filtered = logs?.filter((l) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      l.user_id.toLowerCase().includes(s) ||
      (l.field || '').toLowerCase().includes(s) ||
      (l.reason || '').toLowerCase().includes(s)
    );
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">監査ログ</h2>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder="ユーザー・項目・理由で検索..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {!filtered || filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-gray-400">
            <ClipboardList className="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <p>監査ログがありません</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">日時</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">操作者</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">ロール</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">操作</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">対象項目</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">変更前</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">変更後</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">理由</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2 text-xs text-gray-500 whitespace-nowrap">
                      {formatDate(log.timestamp)}
                    </td>
                    <td className="px-4 py-2 text-sm text-gray-700">{log.user_id}</td>
                    <td className="px-4 py-2 text-xs text-gray-500">{roleLabel(log.user_role)}</td>
                    <td className="px-4 py-2">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${actionColor(log.action)}`}
                      >
                        {actionLabel(log.action)}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-sm text-gray-700">{log.field || '-'}</td>
                    <td className="px-4 py-2 text-xs text-gray-500 max-w-[120px] truncate">
                      {log.old_value || '-'}
                    </td>
                    <td className="px-4 py-2 text-xs text-gray-700 max-w-[120px] truncate">
                      {log.new_value || '-'}
                    </td>
                    <td className="px-4 py-2 text-xs text-gray-500">{log.reason || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
