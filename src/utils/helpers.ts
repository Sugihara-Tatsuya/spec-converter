export function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function confidenceColor(c: number): string {
  if (c >= 0.95) return 'text-success-600';
  if (c >= 0.8) return 'text-warning-600';
  return 'text-danger-600';
}

export function confidenceBg(c: number): string {
  if (c >= 0.95) return 'bg-success-50';
  if (c >= 0.8) return 'bg-warning-50';
  return 'bg-danger-50';
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    processing: '処理中',
    converted: '変換完了',
    needs_review: '要確認',
    editing: '修正中',
    pending_approval: '確定待ち',
    approved: '確定',
    rejected: '差戻し',
    queued: 'キュー待ち',
    completed: '完了',
    failed: '失敗',
    cancelled: 'キャンセル',
  };
  return map[status] || status;
}

export function statusColor(status: string): string {
  const map: Record<string, string> = {
    processing: 'bg-blue-100 text-blue-800',
    converted: 'bg-green-100 text-green-800',
    needs_review: 'bg-yellow-100 text-yellow-800',
    editing: 'bg-orange-100 text-orange-800',
    pending_approval: 'bg-purple-100 text-purple-800',
    approved: 'bg-emerald-100 text-emerald-800',
    rejected: 'bg-red-100 text-red-800',
    queued: 'bg-gray-100 text-gray-800',
    completed: 'bg-green-100 text-green-800',
    failed: 'bg-red-100 text-red-800',
    cancelled: 'bg-gray-100 text-gray-500',
  };
  return map[status] || 'bg-gray-100 text-gray-800';
}

export function roleLabel(role: string): string {
  const map: Record<string, string> = {
    input_staff: '入力担当',
    nutritionist: '栄養士',
    admin: '本社管理者',
  };
  return map[role] || role;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
