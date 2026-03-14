import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../store/db';
import { Link } from 'react-router-dom';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Upload,
  ArrowRight,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import { formatDate } from '../utils/helpers';

export default function Dashboard() {
  const jobs = useLiveQuery(() => db.jobs.orderBy('created_at').reverse().limit(5).toArray());
  const results = useLiveQuery(() => db.results.toArray());

  const totalResults = results?.length ?? 0;
  const approvedCount = results?.filter((r) => r.status === 'approved').length ?? 0;
  const reviewCount = results?.filter((r) => r.status === 'needs_review').length ?? 0;
  const processingCount = results?.filter((r) => r.status === 'processing').length ?? 0;

  const stats = [
    { label: '総変換数', value: totalResults, icon: FileText, color: 'text-primary-600', bg: 'bg-primary-50' },
    { label: '確定済み', value: approvedCount, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: '要確認', value: reviewCount, icon: AlertTriangle, color: 'text-yellow-600', bg: 'bg-yellow-50' },
    { label: '処理中', value: processingCount, icon: Clock, color: 'text-blue-600', bg: 'bg-blue-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">ダッシュボード</h2>
        <Link
          to="/upload"
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium transition-colors"
        >
          <Upload className="w-4 h-4" />
          新規アップロード
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${bg}`}>
                <Icon className={`w-5 h-5 ${color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{value}</p>
                <p className="text-xs text-gray-500">{label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Jobs */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900">最近のジョブ</h3>
          <Link
            to="/jobs"
            className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1"
          >
            すべて表示 <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {!jobs || jobs.length === 0 ? (
          <div className="px-6 py-12 text-center text-gray-400">
            <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <p>ジョブがありません</p>
            <p className="text-sm mt-1">PDFをアップロードして変換を開始してください</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {jobs.map((job) => (
              <Link
                key={job.id}
                to={`/jobs/${job.id}`}
                className="flex items-center justify-between px-6 py-3 hover:bg-gray-50 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900">{job.name}</p>
                  <p className="text-xs text-gray-500">{formatDate(job.created_at)}</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right text-xs text-gray-500">
                    {job.processed_files}/{job.total_files} 件処理済み
                  </div>
                  <StatusBadge status={job.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Link
          to="/upload"
          className="bg-white rounded-xl border border-gray-200 p-5 hover:border-primary-300 hover:shadow-sm transition-all group"
        >
          <Upload className="w-8 h-8 text-primary-500 mb-3 group-hover:text-primary-600" />
          <h4 className="font-semibold text-gray-900 mb-1">PDFアップロード</h4>
          <p className="text-sm text-gray-500">
            規格書PDFをドラッグ&ドロップで一括アップロード
          </p>
        </Link>
        <Link
          to="/results"
          className="bg-white rounded-xl border border-gray-200 p-5 hover:border-primary-300 hover:shadow-sm transition-all group"
        >
          <FileText className="w-8 h-8 text-primary-500 mb-3 group-hover:text-primary-600" />
          <h4 className="font-semibold text-gray-900 mb-1">変換結果確認</h4>
          <p className="text-sm text-gray-500">
            変換結果の確認・修正・承認を行う
          </p>
        </Link>
        <Link
          to="/settings"
          className="bg-white rounded-xl border border-gray-200 p-5 hover:border-primary-300 hover:shadow-sm transition-all group"
        >
          <AlertTriangle className="w-8 h-8 text-yellow-500 mb-3 group-hover:text-yellow-600" />
          <h4 className="font-semibold text-gray-900 mb-1">要確認アイテム</h4>
          <p className="text-sm text-gray-500">
            低信頼度・必須項目欠落の確認が必要な{reviewCount}件
          </p>
        </Link>
      </div>
    </div>
  );
}
