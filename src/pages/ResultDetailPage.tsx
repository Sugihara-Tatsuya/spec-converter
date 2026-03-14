import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getFileData, getUserProfile } from '../store/db';
import StatusBadge from '../components/StatusBadge';
import ConfidenceBadge from '../components/ConfidenceBadge';
import { formatDate, generateId } from '../utils/helpers';
import { downloadPdf } from '../services/pdf-generator';
import {
  ArrowLeft,
  Download,
  Save,
  CheckCircle,
  XCircle,
  Edit3,
  Eye,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import type {
  ConversionResult,
  FieldValue,
  DocumentStatus,
  AuditEntry,
  NutrientKey,
} from '../types/schema';
import { NUTRIENT_LABELS, SPECIFIED_ALLERGENS, QUASI_SPECIFIED_ALLERGENS } from '../types/schema';

function FieldRow({
  label,
  field,
  onEdit,
  isEditing,
  threshold,
}: {
  label: string;
  field: FieldValue;
  onEdit: (newValue: string) => void;
  isEditing: boolean;
  threshold: number;
}) {
  const [editValue, setEditValue] = useState(field.normalized_value);
  const isLow = field.field_confidence > 0 && field.field_confidence < threshold;

  return (
    <tr className={isLow ? 'bg-yellow-50' : ''}>
      <td className="px-4 py-2 text-sm font-medium text-gray-700 whitespace-nowrap w-40">
        {label}
      </td>
      <td className="px-4 py-2 text-sm">
        {isEditing ? (
          <input
            type="text"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={() => onEdit(editValue)}
            className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
        ) : (
          <span className={field.manually_edited ? 'text-blue-700 font-medium' : 'text-gray-900'}>
            {field.normalized_value || <span className="text-gray-300">-</span>}
          </span>
        )}
      </td>
      <td className="px-4 py-2 text-center">
        {field.field_confidence > 0 && <ConfidenceBadge value={field.field_confidence} />}
      </td>
      <td className="px-4 py-2 text-xs text-gray-400 max-w-[200px] truncate">
        {field.source_text || '-'}
      </td>
    </tr>
  );
}

function Section({
  title,
  defaultOpen = true,
  children,
  warningCount = 0,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  warningCount?: number;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors"
      >
        <div className="flex items-center gap-2">
          {open ? (
            <ChevronDown className="w-4 h-4 text-gray-500" />
          ) : (
            <ChevronRight className="w-4 h-4 text-gray-500" />
          )}
          <h4 className="font-semibold text-gray-800 text-sm">{title}</h4>
          {warningCount > 0 && (
            <span className="flex items-center gap-1 text-xs text-yellow-600 bg-yellow-100 px-2 py-0.5 rounded-full">
              <AlertTriangle className="w-3 h-3" /> {warningCount}
            </span>
          )}
        </div>
      </button>
      {open && <div className="p-0">{children}</div>}
    </div>
  );
}

export default function ResultDetailPage() {
  const { resultId } = useParams<{ resultId: string }>();
  const result = useLiveQuery(() => (resultId ? db.results.get(resultId) : undefined), [resultId]);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<ConversionResult | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const threshold = 0.8;

  useEffect(() => {
    if (result) {
      setEditData(structuredClone(result));
    }
  }, [result]);

  // Load original PDF for preview
  useEffect(() => {
    if (!resultId) return;
    getFileData(resultId).then((data) => {
      if (data) {
        const blob = new Blob([data], { type: 'application/pdf' });
        setPdfUrl(URL.createObjectURL(blob));
      }
    });
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [resultId]);

  if (!result || !editData) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p>結果が見つかりません</p>
        <Link to="/results" className="text-primary-600 text-sm mt-2 inline-block">
          一覧に戻る
        </Link>
      </div>
    );
  }

  const updateField = (
    section: 'basic_info' | 'food_info',
    key: string,
    newValue: string
  ) => {
    setEditData((prev) => {
      if (!prev) return prev;
      const clone = structuredClone(prev);
      const field = (clone[section] as unknown as Record<string, FieldValue>)[key];
      if (field) {
        field.normalized_value = newValue;
        field.manually_edited = true;
      }
      return clone;
    });
  };

  const handleSave = async () => {
    if (!editData || !resultId) return;
    const profile = await getUserProfile();
    const auditEntry: AuditEntry = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      user_id: profile.id,
      user_role: profile.role,
      action: 'edit',
      reason: '手動修正',
    };
    editData.audit.push(auditEntry);
    editData.status = 'editing';
    editData.updated_at = new Date().toISOString();
    await db.results.put(editData);
    await db.auditLogs.add(auditEntry);
    setIsEditing(false);
  };

  const handleStatusChange = async (newStatus: DocumentStatus) => {
    if (!resultId) return;
    const profile = await getUserProfile();
    const action = newStatus === 'approved' ? 'approve' as const : 'reject' as const;
    const auditEntry: AuditEntry = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      user_id: profile.id,
      user_role: profile.role,
      action,
    };
    await db.results.update(resultId, {
      status: newStatus,
      updated_at: new Date().toISOString(),
    });
    await db.auditLogs.add(auditEntry);
  };

  const basicInfoFields: { key: keyof typeof editData.basic_info; label: string }[] = [
    { key: 'product_name', label: '食品名' },
    { key: 'kana_name', label: 'カナ名称' },
    { key: 'display_name', label: '表示名' },
    { key: 'manufacturer', label: 'メーカー' },
    { key: 'jan_code', label: 'JANコード' },
    { key: 'itf_code', label: 'ITFコード' },
    { key: 'search_category', label: '検索分類' },
    { key: 'menu_packaging_unit', label: '献立包装単位' },
    { key: 'order_packaging_unit', label: '発注包装単位' },
    { key: 'quantity_per_case', label: '入り数' },
    { key: 'waste_rate', label: '廃棄率' },
  ];

  const foodInfoFields: { key: keyof typeof editData.food_info; label: string }[] = [
    { key: 'temperature_category', label: '温度帯区分' },
    { key: 'production_area', label: '生産地' },
    { key: 'product_features', label: '商品特長' },
    { key: 'thaw_method_1', label: '解凍方法1' },
    { key: 'thaw_method_2', label: '解凍方法2' },
    { key: 'heating_method', label: '加熱方法' },
    { key: 'handling_method', label: '食品取扱方法' },
    { key: 'shelf_life', label: '賞味期限' },
    { key: 'notes', label: '備考' },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Link to="/results" className="p-2 text-gray-400 hover:text-gray-600">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h2 className="text-lg font-bold text-gray-900 break-all">
              {result.source_file}
            </h2>
            <div className="flex items-center gap-3 mt-1">
              <StatusBadge status={result.status} />
              <ConfidenceBadge value={result.document_confidence} />
              <span className="text-xs text-gray-400">{formatDate(result.created_at)}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!isEditing ? (
            <>
              <button
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                <Edit3 className="w-4 h-4" /> 編集
              </button>
              <button
                onClick={() => downloadPdf(result)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                <Download className="w-4 h-4" /> PDF
              </button>
              {result.status !== 'approved' && (
                <button
                  onClick={() => handleStatusChange('approved')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                >
                  <CheckCircle className="w-4 h-4" /> 確定
                </button>
              )}
              {result.status !== 'rejected' && result.status !== 'approved' && (
                <button
                  onClick={() => handleStatusChange('rejected')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700"
                >
                  <XCircle className="w-4 h-4" /> 差戻し
                </button>
              )}
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  setIsEditing(false);
                  setEditData(structuredClone(result));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                キャンセル
              </button>
              <button
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700"
              >
                <Save className="w-4 h-4" /> 保存
              </button>
            </>
          )}
        </div>
      </div>

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <h4 className="text-sm font-medium text-yellow-800 mb-2 flex items-center gap-1">
            <AlertTriangle className="w-4 h-4" /> 警告 ({result.warnings.length}件)
          </h4>
          <ul className="space-y-1">
            {result.warnings.map((w, i) => (
              <li key={i} className="text-xs text-yellow-700">
                <span className="font-medium">{w.field}:</span> {w.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Left: Extracted data */}
        <div className="space-y-4 order-2 xl:order-1">
          {/* Section 1: Basic Info */}
          <Section title="セクション1: 基本情報">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">項目</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">値</th>
                  <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 w-16">
                    信頼度
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">根拠</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {basicInfoFields.map(({ key, label }) => (
                  <FieldRow
                    key={key}
                    label={label}
                    field={editData.basic_info[key]}
                    isEditing={isEditing}
                    threshold={threshold}
                    onEdit={(v) => updateField('basic_info', key, v)}
                  />
                ))}
              </tbody>
            </table>
          </Section>

          {/* Section 2: Food Info */}
          <Section title="セクション2: 食品情報">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">項目</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">値</th>
                  <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 w-16">
                    信頼度
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">根拠</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {foodInfoFields.map(({ key, label }) => (
                  <FieldRow
                    key={key}
                    label={label}
                    field={editData.food_info[key]}
                    isEditing={isEditing}
                    threshold={threshold}
                    onEdit={(v) => updateField('food_info', key, v)}
                  />
                ))}
              </tbody>
            </table>
          </Section>

          {/* Section 3: Food Composition */}
          <Section title="セクション3: 食品構成（原材料配合）">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">原材料名</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">配合割合</th>
                  <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 w-16">
                    信頼度
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {editData.food_composition.ingredients.length > 0 ? (
                  editData.food_composition.ingredients.map((ing, i) => (
                    <tr key={i}>
                      <td className="px-4 py-2 text-sm text-gray-900">
                        {ing.ingredient_name.normalized_value || '-'}
                      </td>
                      <td className="px-4 py-2 text-sm text-gray-700">
                        {ing.ratio.normalized_value || '-'}
                      </td>
                      <td className="px-4 py-2 text-center">
                        <ConfidenceBadge value={ing.ingredient_name.field_confidence} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-4 py-4 text-sm text-gray-400 text-center">
                      原材料データなし
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Section>

          {/* Section 4: Allergens */}
          <Section title="セクション4: アレルギー情報">
            <div className="p-4 space-y-4">
              <div>
                <h5 className="text-xs font-medium text-gray-500 mb-2">特定原材料（8品目）</h5>
                <div className="flex flex-wrap gap-2">
                  {SPECIFIED_ALLERGENS.map((a) => {
                    const has = editData.allergens.specified_materials.includes(a);
                    return (
                      <span
                        key={a}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          has
                            ? 'bg-red-100 text-red-800 ring-1 ring-red-300'
                            : 'bg-gray-100 text-gray-400'
                        }`}
                      >
                        {a}
                      </span>
                    );
                  })}
                </div>
              </div>
              <div>
                <h5 className="text-xs font-medium text-gray-500 mb-2">
                  特定原材料に準ずるもの（20品目）
                </h5>
                <div className="flex flex-wrap gap-2">
                  {QUASI_SPECIFIED_ALLERGENS.map((a) => {
                    const has = editData.allergens.quasi_specified.includes(a);
                    return (
                      <span
                        key={a}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          has
                            ? 'bg-orange-100 text-orange-800 ring-1 ring-orange-300'
                            : 'bg-gray-100 text-gray-400'
                        }`}
                      >
                        {a}
                      </span>
                    );
                  })}
                </div>
              </div>
              {editData.allergens.contamination_info.raw_value && (
                <div>
                  <h5 className="text-xs font-medium text-gray-500 mb-1">
                    コンタミネーション情報
                  </h5>
                  <p className="text-sm text-gray-700">
                    {editData.allergens.contamination_info.normalized_value}
                  </p>
                </div>
              )}
            </div>
          </Section>

          {/* Section 5: Nutrition */}
          <Section title="セクション5: 成分情報（100g当たり）" defaultOpen={false}>
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">成分</th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-gray-500">値</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">単位</th>
                  <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 w-16">
                    信頼度
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(Object.entries(NUTRIENT_LABELS) as [NutrientKey, { label: string; unit: string }][]).map(
                  ([key, { label, unit }]) => {
                    const field = editData.nutrition.nutrients[key];
                    if (!field) return null;
                    return (
                      <tr key={key}>
                        <td className="px-4 py-1.5 text-sm text-gray-700">{label}</td>
                        <td className="px-4 py-1.5 text-sm text-gray-900 text-right font-mono">
                          {field.normalized_value || '-'}
                        </td>
                        <td className="px-4 py-1.5 text-xs text-gray-500">{unit}</td>
                        <td className="px-4 py-1.5 text-center">
                          <ConfidenceBadge value={field.field_confidence} />
                        </td>
                      </tr>
                    );
                  }
                )}
              </tbody>
            </table>
          </Section>

          {/* Section 6: Quality/Hygiene */}
          <Section title="セクション6: 品質・衛生情報" defaultOpen={false}>
            <table className="w-full">
              <tbody className="divide-y divide-gray-100">
                {[
                  { label: '品質規格', field: editData.quality_info.quality_standards },
                  { label: '衛生規格', field: editData.quality_info.hygiene_standards },
                  { label: '製造工程', field: editData.quality_info.manufacturing_process },
                  { label: '一括表示', field: editData.quality_info.label_display },
                ].map(({ label, field }) => (
                  <tr key={label}>
                    <td className="px-4 py-2 text-sm font-medium text-gray-700 w-32">{label}</td>
                    <td className="px-4 py-2 text-sm text-gray-900 whitespace-pre-wrap">
                      {field.normalized_value || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        </div>

        {/* Right: Original PDF preview */}
        <div className="order-1 xl:order-2">
          <div className="sticky top-4">
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-200 flex items-center gap-2">
                <Eye className="w-4 h-4 text-gray-500" />
                <h4 className="text-sm font-medium text-gray-700">元PDF プレビュー</h4>
              </div>
              {pdfUrl ? (
                <iframe
                  src={pdfUrl}
                  className="w-full bg-gray-100"
                  style={{ height: 'calc(100vh - 200px)', minHeight: '500px' }}
                  title="PDF Preview"
                />
              ) : (
                <div className="flex items-center justify-center h-96 text-gray-400 text-sm">
                  PDFプレビューを読み込み中...
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
