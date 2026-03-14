import type {
  FieldValue,
  BasicInfo,
  FoodInfo,
  FoodComposition,
  QualityInfo,
  Warning,
  NutrientKey,
} from '../types/schema';
import { createEmptyFieldValue } from '../types/schema';

interface ClaudeErrorResponse {
  type: 'error';
  error: { type: string; message: string };
}

const EXTRACTION_PROMPT = `あなたは食品規格書（商品規格書・商品仕様書）からデータを正確に抽出するAIアシスタントです。
添付された画像は食品規格書のPDFページです。すべてのページを注意深く確認し、以下のJSON形式でデータを抽出してください。

# 抽出ルール

## 共通ルール
- 各フィールドは以下の形式で返してください:
  {
    "raw_value": "原文のまま",
    "normalized_value": "正規化した値（単位統一・表記揺れ修正済み）",
    "field_confidence": 0.0〜1.0の信頼度スコア,
    "source_page": 該当ページ番号（1始まり）,
    "source_text": "値を読み取った周辺テキスト"
  }
- 該当する情報が見つからない場合は raw_value と normalized_value を空文字列 "" にし、field_confidence を 0.0 にしてください。
- 信頼度スコアの目安: 1.0=明確, 0.8=ほぼ確実, 0.5=推測含む, 0.2=不確実, 0.0=情報なし

## 1. 基本情報 (basic_info)
- product_name: 商品名・品名
- kana_name: カナ名称
- display_name: 表示名
- search_category: 検索分類
- menu_packaging_unit: 献立包装単位（例: 70g/枚）
- order_packaging_unit: 発注包装単位（例: 70g×5/袋）
- quantity_per_case: ケース入数
- waste_rate: 廃棄率（%）
- manufacturer: 製造者・メーカー名
- jan_code: JANコード
- itf_code: ITFコード

## 2. 食品情報 (food_info)
- temperature_category: 温度帯区分（常温/冷蔵/冷凍）
- production_area: 最終加工地・生産地
- product_features: 商品特長・使用方法
- thaw_method_1: 解凍方法1
- thaw_method_2: 解凍方法2
- heating_method: 加熱方法
- handling_method: 保存方法・取扱方法
- shelf_life: 賞味期限（例: 製造日より180日）
- notes: 備考

## 3. 食品構成 (food_composition)
- ingredients: 配合表（配列）各要素は:
  { "ingredient_name": FieldValue, "ratio": FieldValue }
- calculation_category: 計算区分（あり/なし）

## 4. アレルギー情報 (allergens)
- specified_materials: 含まれる特定原材料8品目の名前リスト（文字列配列）
  対象: えび, かに, くるみ, 小麦, そば, 卵, 乳, 落花生
- quasi_specified: 含まれる準特定原材料20品目の名前リスト（文字列配列）
  対象: アーモンド, あわび, いか, いくら, オレンジ, カシューナッツ, キウイフルーツ, ごま, さけ, さば, ゼラチン, 大豆, 鶏肉, バナナ, 豚肉, まつたけ, もも, やまいも, りんご, マカダミアナッツ
- contamination_info: コンタミネーション情報 (FieldValue)

## 5. 栄養成分情報 (nutrition) - 100g当たり
nutrients オブジェクト内に以下のキーで:
energy_kcal, moisture, protein, fat, carbohydrate, ash, sodium, potassium, calcium, magnesium, phosphorus, iron, zinc, copper, manganese, retinol, vitamin_d, vitamin_b1, vitamin_b2, niacin, vitamin_c, dietary_fiber_total, dietary_fiber_soluble, dietary_fiber_insoluble, salt_equivalent
※記載がある成分のみ含めてください

## 6. 品質・衛生情報 (quality_info)
- quality_standards: 品質規格
- hygiene_standards: 衛生規格（一般生菌、大腸菌群等）
- manufacturing_process: 製造工程概要
- label_display: 一括表示内容

## 7. warnings（配列）
欠落項目や注意点を { "field": "項目名", "message": "警告内容", "severity": "error"|"warning"|"info" } 形式で。

## 8. document_confidence: 文書全体の信頼度 (0.0〜1.0)

JSONのみを出力し、説明文は不要です。`;

function buildImageContentBlocks(imageDataUrls: string[]) {
  return imageDataUrls.map((dataUrl) => {
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) throw new Error('Invalid data URL format.');
    return {
      type: 'image' as const,
      source: { type: 'base64' as const, media_type: match[1], data: match[2] },
    };
  });
}

function parseJsonFromResponse(text: string): unknown {
  try { return JSON.parse(text); } catch { /* ignore */ }
  const codeFenceMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (codeFenceMatch) {
    try { return JSON.parse(codeFenceMatch[1].trim()); } catch { /* ignore */ }
  }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try { return JSON.parse(text.slice(firstBrace, lastBrace + 1)); } catch { /* ignore */ }
  }
  throw new Error('AIレスポンスからJSONを抽出できませんでした。');
}

function normalizeFieldValue(val: unknown): FieldValue {
  if (!val || typeof val !== 'object') {
    const str = val != null ? String(val) : '';
    return { ...createEmptyFieldValue(), raw_value: str, normalized_value: str };
  }
  const obj = val as Record<string, unknown>;
  return {
    raw_value: typeof obj.raw_value === 'string' ? obj.raw_value : '',
    normalized_value: typeof obj.normalized_value === 'string' ? obj.normalized_value : '',
    field_confidence: typeof obj.field_confidence === 'number' ? Math.max(0, Math.min(1, obj.field_confidence)) : 0,
    source_page: typeof obj.source_page === 'number' ? obj.source_page : 0,
    source_text: typeof obj.source_text === 'string' ? obj.source_text : '',
  };
}

function normalizeSection(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      result[key] = value.map((item) =>
        item && typeof item === 'object' ? normalizeSection(item) : item
      );
    } else if (value && typeof value === 'object' && 'raw_value' in (value as Record<string, unknown>)) {
      result[key] = normalizeFieldValue(value);
    } else if (value && typeof value === 'object') {
      result[key] = normalizeSection(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

function ensureFieldValue(obj: Record<string, unknown>, key: string): FieldValue {
  const val = obj[key];
  if (val && typeof val === 'object' && 'raw_value' in (val as Record<string, unknown>)) {
    return normalizeFieldValue(val);
  }
  return createEmptyFieldValue();
}

export interface ExtractedResult {
  document_confidence: number;
  basic_info: BasicInfo;
  food_info: FoodInfo;
  food_composition: FoodComposition;
  allergens: { specified_materials: string[]; quasi_specified: string[]; contamination_info: FieldValue };
  nutrition: { basis: string; nutrients: Partial<Record<NutrientKey, FieldValue>> };
  quality_info: QualityInfo;
  warnings: Warning[];
}

export async function extractFromPdf(
  apiKey: string,
  model: string,
  imageDataUrls: string[],
): Promise<ExtractedResult> {
  if (!apiKey) throw new Error('APIキーが設定されていません。');
  if (imageDataUrls.length === 0) throw new Error('画像データが提供されていません。');

  const content = [
    ...buildImageContentBlocks(imageDataUrls),
    { type: 'text' as const, text: EXTRACTION_PROMPT },
  ];

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({ model, max_tokens: 8192, messages: [{ role: 'user', content }] }),
  });

  if (!response.ok) {
    let errorMessage: string;
    try {
      const errorBody = (await response.json()) as ClaudeErrorResponse;
      errorMessage = errorBody?.error?.message ?? response.statusText;
    } catch { errorMessage = response.statusText; }
    if (response.status === 401) throw new Error('APIキーが無効です。');
    if (response.status === 429) throw new Error('APIレート制限に達しました。しばらく待ってから再試行してください。');
    throw new Error(`API エラー (${response.status}): ${errorMessage}`);
  }

  const responseBody = await response.json();
  const textBlock = responseBody.content?.find((b: { type: string }) => b.type === 'text');
  if (!textBlock?.text) throw new Error('AIレスポンスにテキストが含まれていません。');

  const rawData = parseJsonFromResponse(textBlock.text) as Record<string, unknown>;

  // Normalize sections
  const bi = normalizeSection(rawData.basic_info || {});
  const fi = normalizeSection(rawData.food_info || {});
  const fc = normalizeSection(rawData.food_composition || {});
  const al = rawData.allergens as Record<string, unknown> || {};
  const nu = normalizeSection(rawData.nutrition || {});
  const qi = normalizeSection(rawData.quality_info || {});
  const warnings = Array.isArray(rawData.warnings) ? rawData.warnings as Warning[] : [];

  const basic_info: BasicInfo = {
    product_name: ensureFieldValue(bi, 'product_name'),
    kana_name: ensureFieldValue(bi, 'kana_name'),
    display_name: ensureFieldValue(bi, 'display_name'),
    search_category: ensureFieldValue(bi, 'search_category'),
    menu_packaging_unit: ensureFieldValue(bi, 'menu_packaging_unit'),
    order_packaging_unit: ensureFieldValue(bi, 'order_packaging_unit'),
    quantity_per_case: ensureFieldValue(bi, 'quantity_per_case'),
    waste_rate: ensureFieldValue(bi, 'waste_rate'),
    manufacturer: ensureFieldValue(bi, 'manufacturer'),
    jan_code: ensureFieldValue(bi, 'jan_code'),
    itf_code: ensureFieldValue(bi, 'itf_code'),
  };

  const food_info: FoodInfo = {
    temperature_category: ensureFieldValue(fi, 'temperature_category'),
    production_area: ensureFieldValue(fi, 'production_area'),
    product_features: ensureFieldValue(fi, 'product_features'),
    thaw_method_1: ensureFieldValue(fi, 'thaw_method_1'),
    thaw_method_2: ensureFieldValue(fi, 'thaw_method_2'),
    heating_method: ensureFieldValue(fi, 'heating_method'),
    handling_method: ensureFieldValue(fi, 'handling_method'),
    shelf_life: ensureFieldValue(fi, 'shelf_life'),
    notes: ensureFieldValue(fi, 'notes'),
  };

  const ingredients = Array.isArray(fc.ingredients)
    ? (fc.ingredients as Record<string, unknown>[]).map((ing) => ({
        ingredient_name: ensureFieldValue(ing, 'ingredient_name'),
        ratio: ensureFieldValue(ing, 'ratio'),
      }))
    : [];

  const food_composition: FoodComposition = {
    ingredients,
    calculation_category: ensureFieldValue(fc, 'calculation_category'),
  };

  const specMat = Array.isArray(al.specified_materials) ? al.specified_materials as string[] : [];
  const quasiSpec = Array.isArray(al.quasi_specified) ? al.quasi_specified as string[] : [];
  const contInfo = al.contamination_info;
  const allergens = {
    specified_materials: specMat,
    quasi_specified: quasiSpec,
    contamination_info: contInfo ? normalizeFieldValue(contInfo) : createEmptyFieldValue(),
  };

  // Nutrients
  const nuNutrients = (nu.nutrients || {}) as Record<string, unknown>;
  const nutrients: Partial<Record<NutrientKey, FieldValue>> = {};
  for (const [key, val] of Object.entries(nuNutrients)) {
    if (val && typeof val === 'object' && 'raw_value' in (val as Record<string, unknown>)) {
      nutrients[key as NutrientKey] = normalizeFieldValue(val);
    }
  }

  const quality_info: QualityInfo = {
    quality_standards: ensureFieldValue(qi, 'quality_standards'),
    hygiene_standards: ensureFieldValue(qi, 'hygiene_standards'),
    manufacturing_process: ensureFieldValue(qi, 'manufacturing_process'),
    label_display: ensureFieldValue(qi, 'label_display'),
  };

  const docConf = typeof rawData.document_confidence === 'number'
    ? Math.max(0, Math.min(1, rawData.document_confidence))
    : 0;

  return {
    document_confidence: docConf,
    basic_info,
    food_info,
    food_composition,
    allergens,
    nutrition: { basis: '100g当たり', nutrients },
    quality_info,
    warnings,
  };
}
