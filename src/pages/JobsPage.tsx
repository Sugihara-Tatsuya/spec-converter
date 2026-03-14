import { useLiveQuery } from 'dexie-react-hooks';
import { useParams, Link } from 'react-router-dom';
import { db } from '../store/db';
import StatusBadge from '../components/StatusBadge';
import { formatDate } from '../utils/helpers';
import { ArrowLeft, FileText } from 'lucide-react';

function JobDetail() {
  const { jobId } = useParams<{ jobId: string }>();
  const job = useLiveQuery(() => (jobId ? db.jobs.get(jobId) : undefined), [jobId]);
  const results = useLiveQuery(
    () => (jobId ? db.results.where('job_id').equals(jobId).toArray() : []),
    [jobId]
  );

  if (!job) return <div className="text-gray-500">ジョブが見つかりません</div>;

  const progressPct = job.total_files ? (job.processed_files / job.total_files) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/jobs" className="p-2 text-gray-400 hover:text-gray-600">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h2 className="text-xl font-bold text-gray-900">{job.name}</h2>
          <p className="text-sm text-gray-500">{formatDate(job.created_at)}</p>
        </div>
        <StatusBadge status={job.status} />
      </div>

      {/* Progress */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-gray-700">処理進捗</span>
          <span className="text-sm text-gray-500">
            {job.processed_files} / {job.total_files} 件
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2.5 mb-4">
          <div
            className="bg-primary-500 h-2.5 rounded-full transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="grid grid-cols-4 gap-4 text-center">
          <div>
            <p className="text-lg font-bold text-green-600">{job.success_count}</p>
            <p className="text-xs text-gray-500">成功</p>
          </div>
          <div>
            <p className="text-lg font-bold text-red-600">{job.failed_count}</p>
            <p className="text-xs text-gray-500">失敗</p>
          </div>
          <div>
            <p className="text-lg font-bold text-yellow-600">{job.needs_review_count}</p>
            <p className="text-xs text-gray-500">要確認</p>
          </div>
          <div>
            <p className="text-lg font-bold text-gray-600">
              {job.total_files - job.processed_files}
            </p>
            <p className="text-xs text-gray-500">未処理</p>
          </div>
        </div>
      </div>

      {/* Results list */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900">変換結果一覧</h3>
        </div>
        {!results || results.length === 0 ? (
          <div className="px-6 py-12 text-center text-gray-400">処理結果がありません</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {results.map((r) => (
              <Link
                key={r.id}
                to={`/results/${r.id}`}
                className="flex items-center justify-between px-6 py-3 hover:bg-gray-50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-gray-400 shrink-0" />
                  <span className="text-sm text-gray-700 truncate">{r.source_file}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-500 font-mono">
                    {(r.document_confidence * 100).toFixed(0)}%
                  </span>
                  <StatusBadge status={r.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function JobsList() {
  const jobs = useLiveQuery(() => db.jobs.orderBy('created_at').reverse().toArray());

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">ジョブ管理</h2>

      <div className="bg-white rounded-xl border border-gray-200">
        {!jobs || jobs.length === 0 ? (
          <div className="px-6 py-12 text-center text-gray-400">
            <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <p>ジョブがありません</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {jobs.map((job) => (
              <Link
                key={job.id}
                to={`/jobs/${job.id}`}
                className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900">{job.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {formatDate(job.created_at)}
                    {job.completed_at && ` → ${formatDate(job.completed_at)}`}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">
                      {job.processed_files}/{job.total_files}
                    </p>
                    <p className="text-xs text-gray-500">
                      成功{job.success_count} / 失敗{job.failed_count} / 要確認
                      {job.needs_review_count}
                    </p>
                  </div>
                  <StatusBadge status={job.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function JobsPage() {
  const { jobId } = useParams();
  return jobId ? <JobDetail /> : <JobsList />;
}
