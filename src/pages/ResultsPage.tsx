import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../store/db';
import { Link, useSearchParams } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import ConfidenceBadge from '../components/ConfidenceBadge';
import { formatDate } from '../utils/helpers';
import { FileText, Download, Search, Filter } from 'lucide-react';
import { useState } from 'react';
import { downloadPdf, downloadAllAsZip } from '../services/pdf-generator';

export default function ResultsPage() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(
    searchParams.get('status') || 'all'
  );

  const results = useLiveQuery(() => db.results.orderBy('created_at').reverse().toArray());

  const filtered = results?.filter((r) => {
    const matchesSearch =
      !search ||
      r.source_file.toLowerCase().includes(search.toLowerCase()) ||
      r.basic_info.product_name.normalized_value.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleDownloadAll = async () => {
    if (filtered && filtered.length > 0) {
      await downloadAllAsZip(filtered);
    }
  };

  const statuses: { value: string; label: string }[] = [
    { value: 'all', label: 'すべて' },
    { value: 'converted', label: '変換完了' },
    { value: 'needs_review', label: '要確認' },
    { value: 'editing', label: '修正中' },
    { value: 'pending_approval', label: '確定待ち' },
    { value: 'approved', label: '確定' },
    { value: 'rejected', label: '差戻し' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">変換結果</h2>
        <button
          onClick={handleDownloadAll}
          disabled={!filtered || filtered.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Download className="w-4 h-4" />
          一括ダウンロード (ZIP)
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="ファイル名・商品名で検索..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-400" />
          <div className="flex gap-1 flex-wrap">
            {statuses.map(({ value, label }) => (
              <button
                key={value}
                onClick={() => setStatusFilter(value)}
                className={`px-3 py-1.5 text-xs rounded-full font-medium transition-colors ${
                  statusFilter === value
                    ? 'bg-primary-100 text-primary-700'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {!filtered || filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-gray-400">
            <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <p>変換結果がありません</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    ファイル名
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    商品名
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    メーカー
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                    信頼度
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                    ステータス
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-6 py-3">
                      <Link
                        to={`/results/${r.id}`}
                        className="text-sm text-primary-600 hover:text-primary-700 font-medium truncate block max-w-[240px]"
                      >
                        {r.source_file}
                      </Link>
                      <p className="text-xs text-gray-400">{formatDate(r.created_at)}</p>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 max-w-[200px] truncate">
                      {r.basic_info.product_name.normalized_value || '-'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      {r.basic_info.manufacturer.normalized_value || '-'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <ConfidenceBadge value={r.document_confidence} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <Link
                          to={`/results/${r.id}`}
                          className="text-xs text-primary-600 hover:text-primary-700"
                        >
                          詳細
                        </Link>
                        <button
                          onClick={() => downloadPdf(r)}
                          className="text-xs text-gray-500 hover:text-gray-700"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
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
