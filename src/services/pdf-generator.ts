import type {
  ConversionResult,
  FieldValue,
  NutrientKey,
} from '../types/schema';
import {
  NUTRIENT_LABELS,
  SPECIFIED_ALLERGENS,
  QUASI_SPECIFIED_ALLERGENS,
} from '../types/schema';
import JSZip from 'jszip';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatDate(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * Return a CSS class name based on field confidence level.
 *   - confidence < 0.8  -> "low"   (red highlight)
 *   - confidence < 0.9  -> "mid"   (yellow highlight)
 *   - otherwise         -> ""      (no highlight)
 */
function confidenceClass(field: FieldValue): string {
  if (field.field_confidence < 0.8) return 'low';
  if (field.field_confidence < 0.9) return 'mid';
  return '';
}

function renderFieldCell(field: FieldValue): string {
  const cls = confidenceClass(field);
  const value = escapeHtml(field.normalized_value || field.raw_value || '-');
  const title = `confidence: ${(field.field_confidence * 100).toFixed(1)}%`;
  return `<td class="${cls}" title="${title}">${value}</td>`;
}

function renderFieldRow(label: string, field: FieldValue): string {
  return `<tr><th>${escapeHtml(label)}</th>${renderFieldCell(field)}</tr>`;
}

// ---------------------------------------------------------------------------
// CSS
// ---------------------------------------------------------------------------

const CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    font-family: "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Yu Gothic", "Meiryo", sans-serif;
    font-size: 10pt;
    color: #1a1a1a;
    background: #fff;
    line-height: 1.5;
    padding: 12mm;
  }

  @page {
    size: A4 portrait;
    margin: 12mm;
  }

  @media print {
    body { padding: 0; }
    .no-print { display: none !important; }
    .page-break { page-break-before: always; }
  }

  /* Header / Footer */
  .doc-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    border-bottom: 3px solid #1a56db;
    padding-bottom: 6px;
    margin-bottom: 16px;
  }
  .doc-header h1 {
    font-size: 16pt;
    color: #1a56db;
  }
  .doc-header .meta {
    font-size: 8pt;
    color: #555;
    text-align: right;
  }

  .doc-footer {
    margin-top: 24px;
    padding-top: 8px;
    border-top: 1px solid #ccc;
    font-size: 8pt;
    color: #666;
    display: flex;
    justify-content: space-between;
  }

  /* Sections */
  .section {
    margin-bottom: 18px;
  }
  .section-title {
    font-size: 11pt;
    font-weight: bold;
    color: #fff;
    background: #1a56db;
    padding: 4px 10px;
    margin-bottom: 6px;
    border-radius: 2px;
  }

  /* Tables */
  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 4px;
    font-size: 9pt;
  }
  th, td {
    border: 1px solid #bbb;
    padding: 3px 6px;
    text-align: left;
    vertical-align: top;
  }
  th {
    background: #eef2ff;
    font-weight: 600;
    white-space: nowrap;
    width: 160px;
  }

  /* Confidence highlights */
  td.low {
    background: #fecaca;
  }
  td.mid {
    background: #fef08a;
  }

  /* Allergen grid */
  .allergen-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 2px;
    margin-bottom: 8px;
  }
  .allergen-item {
    border: 1px solid #bbb;
    padding: 2px 6px;
    font-size: 9pt;
    text-align: center;
    background: #f9fafb;
  }
  .allergen-item.present {
    background: #fee2e2;
    font-weight: bold;
    color: #b91c1c;
  }

  /* Nutrition table */
  .nutrition-table th { width: 200px; }
  .nutrition-table td:nth-child(2) { text-align: right; width: 100px; }
  .nutrition-table td:nth-child(3) { width: 60px; }

  /* Warnings */
  .warnings-list {
    list-style: none;
    padding: 0;
  }
  .warnings-list li {
    padding: 3px 8px;
    margin-bottom: 2px;
    font-size: 9pt;
    border-radius: 2px;
  }
  .warnings-list li.error   { background: #fecaca; color: #991b1b; }
  .warnings-list li.warning { background: #fef08a; color: #854d0e; }
  .warnings-list li.info    { background: #dbeafe; color: #1e40af; }

  /* Print button */
  .print-bar {
    position: fixed;
    top: 0; left: 0; right: 0;
    background: #1a56db;
    color: #fff;
    padding: 8px 16px;
    display: flex;
    gap: 12px;
    align-items: center;
    z-index: 1000;
  }
  .print-bar button {
    background: #fff;
    color: #1a56db;
    border: none;
    padding: 6px 16px;
    border-radius: 4px;
    font-weight: bold;
    cursor: pointer;
    font-size: 10pt;
  }
  .print-bar button:hover { background: #e0e7ff; }
`;

// ---------------------------------------------------------------------------
// Section Builders
// ---------------------------------------------------------------------------

function buildBasicInfoSection(r: ConversionResult): string {
  const b = r.basic_info;
  return `
    <div class="section">
      <div class="section-title">1. 基本情報</div>
      <table>
        ${renderFieldRow('商品名', b.product_name)}
        ${renderFieldRow('カナ名', b.kana_name)}
        ${renderFieldRow('表示名称', b.display_name)}
        ${renderFieldRow('検索カテゴリ', b.search_category)}
        ${renderFieldRow('メニュー包装単位', b.menu_packaging_unit)}
        ${renderFieldRow('発注包装単位', b.order_packaging_unit)}
        ${renderFieldRow('入数', b.quantity_per_case)}
        ${renderFieldRow('廃棄率', b.waste_rate)}
        ${renderFieldRow('製造者', b.manufacturer)}
        ${renderFieldRow('JANコード', b.jan_code)}
        ${renderFieldRow('ITFコード', b.itf_code)}
      </table>
    </div>`;
}

function buildFoodInfoSection(r: ConversionResult): string {
  const f = r.food_info;
  return `
    <div class="section">
      <div class="section-title">2. 食品情報</div>
      <table>
        ${renderFieldRow('温度帯', f.temperature_category)}
        ${renderFieldRow('産地', f.production_area)}
        ${renderFieldRow('商品特徴', f.product_features)}
        ${renderFieldRow('解凍方法1', f.thaw_method_1)}
        ${renderFieldRow('解凍方法2', f.thaw_method_2)}
        ${renderFieldRow('加熱方法', f.heating_method)}
        ${renderFieldRow('取扱い方法', f.handling_method)}
        ${renderFieldRow('賞味/消費期限', f.shelf_life)}
        ${renderFieldRow('備考', f.notes)}
      </table>
    </div>`;
}

function buildFoodCompositionSection(r: ConversionResult): string {
  const c = r.food_composition;
  const ingredientRows = c.ingredients
    .map(
      (ing, i) => `
      <tr>
        <td>${i + 1}</td>
        ${renderFieldCell(ing.ingredient_name)}
        ${renderFieldCell(ing.ratio)}
      </tr>`
    )
    .join('');

  const noIngredients =
    c.ingredients.length === 0
      ? '<tr><td colspan="3" style="text-align:center;color:#999;">データなし</td></tr>'
      : '';

  return `
    <div class="section">
      <div class="section-title">3. 食品構成（原材料）</div>
      <table>
        ${renderFieldRow('計算区分', c.calculation_category)}
      </table>
      <table>
        <thead>
          <tr><th style="width:40px">No.</th><th>原材料名</th><th style="width:80px">配合割合</th></tr>
        </thead>
        <tbody>
          ${ingredientRows}${noIngredients}
        </tbody>
      </table>
    </div>`;
}

function buildAllergenSection(r: ConversionResult): string {
  const a = r.allergens;

  const specifiedItems = SPECIFIED_ALLERGENS.map((name) => {
    const present = a.specified_materials.includes(name);
    const cls = present ? 'allergen-item present' : 'allergen-item';
    const mark = present ? '\u2714' : '-';
    return `<div class="${cls}">${escapeHtml(name)} ${mark}</div>`;
  }).join('');

  const quasiItems = QUASI_SPECIFIED_ALLERGENS.map((name) => {
    const present = a.quasi_specified.includes(name);
    const cls = present ? 'allergen-item present' : 'allergen-item';
    const mark = present ? '\u2714' : '-';
    return `<div class="${cls}">${escapeHtml(name)} ${mark}</div>`;
  }).join('');

  return `
    <div class="section">
      <div class="section-title">4. アレルゲン情報</div>
      <h4 style="margin:6px 0 4px;font-size:9pt;">特定原材料（8品目）</h4>
      <div class="allergen-grid">${specifiedItems}</div>
      <h4 style="margin:6px 0 4px;font-size:9pt;">特定原材料に準ずるもの（20品目）</h4>
      <div class="allergen-grid">${quasiItems}</div>
      <table>
        ${renderFieldRow('コンタミネーション情報', a.contamination_info)}
      </table>
    </div>`;
}

function buildNutritionSection(r: ConversionResult): string {
  const n = r.nutrition;
  const nutrientKeys = Object.keys(NUTRIENT_LABELS) as NutrientKey[];

  const rows = nutrientKeys
    .map((key) => {
      const meta = NUTRIENT_LABELS[key];
      const field = n.nutrients[key];
      if (!field) {
        return `<tr><th>${escapeHtml(meta.label)}</th><td style="text-align:right;color:#999;">-</td><td>${escapeHtml(meta.unit)}</td></tr>`;
      }
      const cls = confidenceClass(field);
      const value = escapeHtml(field.normalized_value || field.raw_value || '-');
      const title = `confidence: ${(field.field_confidence * 100).toFixed(1)}%`;
      return `<tr><th>${escapeHtml(meta.label)}</th><td class="${cls}" style="text-align:right;" title="${title}">${value}</td><td>${escapeHtml(meta.unit)}</td></tr>`;
    })
    .join('');

  return `
    <div class="section page-break">
      <div class="section-title">5. 栄養成分情報（${escapeHtml(n.basis || '100g当たり')}）</div>
      <table class="nutrition-table">
        <thead>
          <tr><th>成分名</th><th>含有量</th><th>単位</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function buildQualitySection(r: ConversionResult): string {
  const q = r.quality_info;
  return `
    <div class="section">
      <div class="section-title">6. 品質・衛生情報</div>
      <table>
        ${renderFieldRow('品質基準', q.quality_standards)}
        ${renderFieldRow('衛生基準', q.hygiene_standards)}
        ${renderFieldRow('製造工程', q.manufacturing_process)}
        ${renderFieldRow('表示ラベル', q.label_display)}
      </table>
    </div>`;
}

function buildWarningsSection(r: ConversionResult): string {
  if (r.warnings.length === 0) return '';

  const items = r.warnings
    .map(
      (w) =>
        `<li class="${w.severity}">[${escapeHtml(w.field)}] ${escapeHtml(w.message)}</li>`
    )
    .join('');

  return `
    <div class="section">
      <div class="section-title">注意事項・警告</div>
      <ul class="warnings-list">${items}</ul>
    </div>`;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generate a complete HTML document string representing the unified-format
 * specification sheet for the given ConversionResult.
 *
 * The HTML is self-contained (inline CSS, no external assets) and
 * optimised for A4 print output via the browser's Print dialog.
 */
export function generateUnifiedPdfHtml(result: ConversionResult): string {
  const confidencePct = (result.document_confidence * 100).toFixed(1);
  const now = new Date();
  const generatedAt = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(result.basic_info.product_name.normalized_value || result.source_file)} - 統一規格書</title>
  <style>${CSS}</style>
</head>
<body>
  <!-- Toolbar (hidden when printing) -->
  <div class="print-bar no-print">
    <span style="font-weight:bold;">統一規格書プレビュー</span>
    <button onclick="window.print()">印刷 / PDF保存</button>
    <button onclick="window.close()">閉じる</button>
  </div>
  <div style="height:48px;" class="no-print"></div>

  <!-- Document Header -->
  <div class="doc-header">
    <h1>食品規格書（統一フォーマット）</h1>
    <div class="meta">
      <div>元ファイル: ${escapeHtml(result.source_file)}</div>
      <div>変換日時: ${escapeHtml(formatDate(result.created_at))}</div>
      <div>出力日時: ${generatedAt}</div>
      <div>ステータス: ${escapeHtml(result.status)}</div>
    </div>
  </div>

  ${buildBasicInfoSection(result)}
  ${buildFoodInfoSection(result)}
  ${buildFoodCompositionSection(result)}
  ${buildAllergenSection(result)}
  ${buildNutritionSection(result)}
  ${buildQualitySection(result)}
  ${buildWarningsSection(result)}

  <!-- Footer -->
  <div class="doc-footer">
    <span>文書信頼度: ${confidencePct}%</span>
    <span>警告数: ${result.warnings.length}件</span>
    <span>ID: ${escapeHtml(result.id)}</span>
  </div>
</body>
</html>`;
}

/**
 * Wrap the generated HTML into a Blob that can be downloaded or opened
 * in a new browser tab.  The MIME type is `text/html` so browsers will
 * render it directly, making it easy to print to PDF via Ctrl+P / Cmd+P.
 */
export function generateUnifiedPdfBlob(result: ConversionResult): Blob {
  const html = generateUnifiedPdfHtml(result);
  return new Blob([html], { type: 'text/html;charset=utf-8' });
}

/**
 * Trigger an immediate file download of the HTML-based specification sheet.
 *
 * The downloaded file uses the `.html` extension so it can be opened in any
 * browser and printed to PDF.  The filename is derived from the product name
 * or the source file name.
 */
export function downloadPdf(result: ConversionResult): void {
  const blob = generateUnifiedPdfBlob(result);
  const url = URL.createObjectURL(blob);

  const productName =
    result.basic_info.product_name.normalized_value ||
    result.source_file.replace(/\.[^.]+$/, '');
  const safeName = productName.replace(/[\\/:*?"<>|]/g, '_');
  const filename = `${safeName}_統一規格書.html`;

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();

  // Clean up
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Bundle multiple ConversionResult HTML files into a single ZIP archive
 * and trigger a download.  Each entry is named after the product /
 * source file.
 *
 * Requires JSZip to be installed (`npm install jszip`).
 */
export async function downloadAllAsZip(
  results: ConversionResult[]
): Promise<void> {
  if (results.length === 0) return;

  const zip = new JSZip();

  const usedNames = new Set<string>();

  for (const result of results) {
    const productName =
      result.basic_info.product_name.normalized_value ||
      result.source_file.replace(/\.[^.]+$/, '');
    let safeName = productName.replace(/[\\/:*?"<>|]/g, '_');

    // Deduplicate filenames within the ZIP
    let finalName = safeName;
    let counter = 1;
    while (usedNames.has(finalName)) {
      finalName = `${safeName}_${counter}`;
      counter++;
    }
    usedNames.add(finalName);

    const html = generateUnifiedPdfHtml(result);
    zip.file(`${finalName}_統一規格書.html`, html);
  }

  const content = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(content);

  const now = new Date();
  const ts = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  const filename = `統一規格書_${ts}.zip`;

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();

  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
