// 統一スキーマ型定義（Fu-DAS対応）

export interface FieldValue {
  raw_value: string;
  normalized_value: string;
  field_confidence: number;
  source_page: number;
  source_text: string;
  source_bbox?: { x: number; y: number; w: number; h: number };
  manually_edited?: boolean;
}

export interface BasicInfo {
  product_name: FieldValue;
  kana_name: FieldValue;
  display_name: FieldValue;
  search_category: FieldValue;
  menu_packaging_unit: FieldValue;
  order_packaging_unit: FieldValue;
  quantity_per_case: FieldValue;
  waste_rate: FieldValue;
  manufacturer: FieldValue;
  jan_code: FieldValue;
  itf_code: FieldValue;
}

export interface FoodInfo {
  temperature_category: FieldValue;
  production_area: FieldValue;
  product_features: FieldValue;
  thaw_method_1: FieldValue;
  thaw_method_2: FieldValue;
  heating_method: FieldValue;
  handling_method: FieldValue;
  shelf_life: FieldValue;
  notes: FieldValue;
}

export interface IngredientRow {
  ingredient_name: FieldValue;
  ratio: FieldValue;
}

export interface FoodComposition {
  ingredients: IngredientRow[];
  calculation_category: FieldValue;
}

export interface AllergenInfo {
  specified_materials: string[];
  quasi_specified: string[];
  contamination_info: FieldValue;
}

export type NutrientKey =
  | 'energy_kcal' | 'moisture' | 'protein' | 'fat' | 'carbohydrate'
  | 'ash' | 'sodium' | 'potassium' | 'calcium' | 'magnesium'
  | 'phosphorus' | 'iron' | 'zinc' | 'copper' | 'manganese'
  | 'retinol' | 'alpha_carotene' | 'beta_carotene' | 'beta_cryptoxanthin'
  | 'beta_carotene_equivalent' | 'retinol_activity_equivalent'
  | 'vitamin_d' | 'alpha_tocopherol' | 'beta_tocopherol'
  | 'gamma_tocopherol' | 'delta_tocopherol' | 'vitamin_k'
  | 'vitamin_b1' | 'vitamin_b2' | 'niacin' | 'vitamin_b6'
  | 'vitamin_b12' | 'folic_acid' | 'pantothenic_acid' | 'biotin'
  | 'vitamin_c' | 'dietary_fiber_soluble' | 'dietary_fiber_insoluble'
  | 'dietary_fiber_total' | 'salt_equivalent';

export const NUTRIENT_LABELS: Record<NutrientKey, { label: string; unit: string }> = {
  energy_kcal: { label: 'エネルギー', unit: 'kcal' },
  moisture: { label: '水分', unit: 'g' },
  protein: { label: 'たんぱく質', unit: 'g' },
  fat: { label: '脂質', unit: 'g' },
  carbohydrate: { label: '炭水化物', unit: 'g' },
  ash: { label: '灰分', unit: 'g' },
  sodium: { label: 'ナトリウム', unit: 'mg' },
  potassium: { label: 'カリウム', unit: 'mg' },
  calcium: { label: 'カルシウム', unit: 'mg' },
  magnesium: { label: 'マグネシウム', unit: 'mg' },
  phosphorus: { label: 'リン', unit: 'mg' },
  iron: { label: '鉄', unit: 'mg' },
  zinc: { label: '亜鉛', unit: 'mg' },
  copper: { label: '銅', unit: 'mg' },
  manganese: { label: 'マンガン', unit: 'mg' },
  retinol: { label: 'レチノール', unit: 'μg' },
  alpha_carotene: { label: 'αカロテン', unit: 'μg' },
  beta_carotene: { label: 'βカロテン', unit: 'μg' },
  beta_cryptoxanthin: { label: 'βクリプトキサンチン', unit: 'μg' },
  beta_carotene_equivalent: { label: 'βカロテン当量', unit: 'μg' },
  retinol_activity_equivalent: { label: 'レチノール活性当量', unit: 'μg' },
  vitamin_d: { label: 'ビタミンD', unit: 'μg' },
  alpha_tocopherol: { label: 'α-トコフェロール', unit: 'mg' },
  beta_tocopherol: { label: 'β-トコフェロール', unit: 'mg' },
  gamma_tocopherol: { label: 'γ-トコフェロール', unit: 'mg' },
  delta_tocopherol: { label: 'δ-トコフェロール', unit: 'mg' },
  vitamin_k: { label: 'ビタミンK', unit: 'μg' },
  vitamin_b1: { label: 'ビタミンB1', unit: 'mg' },
  vitamin_b2: { label: 'ビタミンB2', unit: 'mg' },
  niacin: { label: 'ナイアシン', unit: 'mg' },
  vitamin_b6: { label: 'ビタミンB6', unit: 'mg' },
  vitamin_b12: { label: 'ビタミンB12', unit: 'μg' },
  folic_acid: { label: '葉酸', unit: 'μg' },
  pantothenic_acid: { label: 'パントテン酸', unit: 'mg' },
  biotin: { label: 'ビオチン', unit: 'μg' },
  vitamin_c: { label: 'ビタミンC', unit: 'mg' },
  dietary_fiber_soluble: { label: '水溶性食物繊維', unit: 'g' },
  dietary_fiber_insoluble: { label: '不溶性食物繊維', unit: 'g' },
  dietary_fiber_total: { label: '食物繊維総量', unit: 'g' },
  salt_equivalent: { label: '食塩相当量', unit: 'g' },
};

export interface NutritionInfo {
  basis: string; // "100g当たり"
  nutrients: Partial<Record<NutrientKey, FieldValue>>;
}

export interface QualityInfo {
  quality_standards: FieldValue;
  hygiene_standards: FieldValue;
  manufacturing_process: FieldValue;
  label_display: FieldValue;
}

export interface Warning {
  field: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
}

export type DocumentStatus =
  | 'processing'
  | 'converted'
  | 'needs_review'
  | 'editing'
  | 'pending_approval'
  | 'approved'
  | 'rejected';

export interface AuditEntry {
  id: string;
  timestamp: string;
  user_id: string;
  user_role: UserRole;
  action: 'create' | 'edit' | 'approve' | 'reject' | 'reprocess';
  field?: string;
  old_value?: string;
  new_value?: string;
  reason?: string;
}

export interface ConversionResult {
  id: string;
  source_file: string;
  source_file_size: number;
  job_id: string;
  document_confidence: number;
  status: DocumentStatus;
  basic_info: BasicInfo;
  food_info: FoodInfo;
  food_composition: FoodComposition;
  allergens: AllergenInfo;
  nutrition: NutritionInfo;
  quality_info: QualityInfo;
  warnings: Warning[];
  audit: AuditEntry[];
  created_at: string;
  updated_at: string;
}

export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';

export interface Job {
  id: string;
  name: string;
  status: JobStatus;
  total_files: number;
  processed_files: number;
  success_count: number;
  failed_count: number;
  needs_review_count: number;
  created_at: string;
  updated_at: string;
  completed_at?: string;
}

export type UserRole = 'input_staff' | 'nutritionist' | 'admin';

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
}

export interface AppSettings {
  api_key: string;
  ai_model: string;
  confidence_threshold: number;
  concurrent_limit: number;
  retention_days_pdf: number;
  retention_days_json: number;
  retention_days_log: number;
  notification_email: string;
}

export function createEmptyFieldValue(): FieldValue {
  return {
    raw_value: '',
    normalized_value: '',
    field_confidence: 0,
    source_page: 0,
    source_text: '',
  };
}

export function createEmptyConversionResult(id: string, sourceFile: string, jobId: string): ConversionResult {
  const emptyField = createEmptyFieldValue;
  return {
    id,
    source_file: sourceFile,
    source_file_size: 0,
    job_id: jobId,
    document_confidence: 0,
    status: 'processing',
    basic_info: {
      product_name: emptyField(),
      kana_name: emptyField(),
      display_name: emptyField(),
      search_category: emptyField(),
      menu_packaging_unit: emptyField(),
      order_packaging_unit: emptyField(),
      quantity_per_case: emptyField(),
      waste_rate: emptyField(),
      manufacturer: emptyField(),
      jan_code: emptyField(),
      itf_code: emptyField(),
    },
    food_info: {
      temperature_category: emptyField(),
      production_area: emptyField(),
      product_features: emptyField(),
      thaw_method_1: emptyField(),
      thaw_method_2: emptyField(),
      heating_method: emptyField(),
      handling_method: emptyField(),
      shelf_life: emptyField(),
      notes: emptyField(),
    },
    food_composition: {
      ingredients: [],
      calculation_category: emptyField(),
    },
    allergens: {
      specified_materials: [],
      quasi_specified: [],
      contamination_info: emptyField(),
    },
    nutrition: {
      basis: '100g当たり',
      nutrients: {},
    },
    quality_info: {
      quality_standards: emptyField(),
      hygiene_standards: emptyField(),
      manufacturing_process: emptyField(),
      label_display: emptyField(),
    },
    warnings: [],
    audit: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export const SPECIFIED_ALLERGENS = ['えび', 'かに', 'くるみ', '小麦', 'そば', '卵', '乳', '落花生'] as const;
export const QUASI_SPECIFIED_ALLERGENS = [
  'アーモンド', 'あわび', 'いか', 'いくら', 'オレンジ',
  'カシューナッツ', 'キウイフルーツ', 'ごま', 'さけ', 'さば',
  'ゼラチン', '大豆', '鶏肉', 'バナナ', '豚肉',
  'まつたけ', 'もも', 'やまいも', 'りんご', 'マカダミアナッツ',
] as const;
