import { useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, FileText, X, AlertCircle, Loader2 } from 'lucide-react';
import { db, getSettings } from '../store/db';
import { pdfToImages } from '../services/pdf-reader';
import { extractFromPdf } from '../services/ai';
import { generateId } from '../utils/helpers';
import { createEmptyConversionResult } from '../types/schema';
import type { Job, ConversionResult } from '../types/schema';

export default function UploadPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, currentFile: '' });
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const handleFiles = useCallback((newFiles: FileList | File[]) => {
    const pdfs = Array.from(newFiles).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    setFiles((prev) => [...prev, ...pdfs]);
    setError(null);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (files.length === 0) return;

    const settings = await getSettings();
    if (!settings.api_key) {
      setError('APIキーが設定されていません。設定画面からAPIキーを入力してください。');
      return;
    }

    setIsProcessing(true);
    setError(null);

    const jobId = generateId();
    const job: Job = {
      id: jobId,
      name: `変換ジョブ ${new Date().toLocaleDateString('ja-JP')} (${files.length}件)`,
      status: 'processing',
      total_files: files.length,
      processed_files: 0,
      success_count: 0,
      failed_count: 0,
      needs_review_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    await db.jobs.add(job);

    setProgress({ current: 0, total: files.length, currentFile: '' });

    const concurrentLimit = settings.concurrent_limit || 5;
    const queue = [...files];
    let processed = 0;
    let successCount = 0;
    let failedCount = 0;
    let reviewCount = 0;

    const processFile = async (file: File) => {
      const resultId = generateId();
      setProgress((p) => ({ ...p, currentFile: file.name }));

      try {
        // Save uploaded file
        await db.uploadedFiles.add({
          id: resultId,
          job_id: jobId,
          filename: file.name,
          data: await file.arrayBuffer(),
          created_at: new Date().toISOString(),
        });

        // Convert PDF to images
        const images = await pdfToImages(file);

        // Extract data via AI
        const extracted = await extractFromPdf(settings.api_key, settings.ai_model, images);

        // Create result
        const result: ConversionResult = {
          ...createEmptyConversionResult(resultId, file.name, jobId),
          id: resultId,
          source_file: file.name,
          source_file_size: file.size,
          job_id: jobId,
          document_confidence: extracted.document_confidence,
          basic_info: extracted.basic_info,
          food_info: extracted.food_info,
          food_composition: extracted.food_composition,
          allergens: extracted.allergens,
          nutrition: extracted.nutrition,
          quality_info: extracted.quality_info,
          warnings: extracted.warnings,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        // Determine status based on confidence
        const hasLowConfidence = result.document_confidence < settings.confidence_threshold;
        const hasMissingRequired = !result.basic_info.product_name.raw_value;

        if (hasLowConfidence || hasMissingRequired) {
          result.status = 'needs_review';
          reviewCount++;
        } else {
          result.status = 'converted';
        }

        await db.results.add(result);
        successCount++;
      } catch (err) {
        console.error(`Failed to process ${file.name}:`, err);
        const failedResult = createEmptyConversionResult(resultId, file.name, jobId);
        failedResult.status = 'needs_review';
        failedResult.warnings = [
          {
            field: '_system',
            message: `処理エラー: ${err instanceof Error ? err.message : '不明なエラー'}`,
            severity: 'error',
          },
        ];
        await db.results.add(failedResult);
        failedCount++;
      }

      processed++;
      setProgress((p) => ({ ...p, current: processed }));
      await db.jobs.update(jobId, {
        processed_files: processed,
        success_count: successCount,
        failed_count: failedCount,
        needs_review_count: reviewCount,
        updated_at: new Date().toISOString(),
      });
    };

    // Process with concurrency limit
    const executing: Promise<void>[] = [];
    for (const file of queue) {
      const p = processFile(file).then(() => {
        executing.splice(executing.indexOf(p), 1);
      });
      executing.push(p);
      if (executing.length >= concurrentLimit) {
        await Promise.race(executing);
      }
    }
    await Promise.all(executing);

    // Finalize job
    await db.jobs.update(jobId, {
      status: failedCount === files.length ? 'failed' : 'completed',
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    setIsProcessing(false);
    navigate(`/jobs/${jobId}`);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-900">規格書PDFアップロード</h2>

      {error && (
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {error}
        </div>
      )}

      {isProcessing ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8">
          <div className="text-center mb-6">
            <Loader2 className="w-12 h-12 text-primary-500 animate-spin mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900">変換処理中...</h3>
            <p className="text-sm text-gray-500 mt-1">
              {progress.currentFile && `現在: ${progress.currentFile}`}
            </p>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3 mb-2">
            <div
              className="bg-primary-500 h-3 rounded-full transition-all duration-300"
              style={{
                width: `${progress.total ? (progress.current / progress.total) * 100 : 0}%`,
              }}
            />
          </div>
          <p className="text-sm text-gray-500 text-center">
            {progress.current} / {progress.total} 件完了
          </p>
        </div>
      ) : (
        <>
          {/* Drop zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-primary-400 bg-primary-50'
                : 'border-gray-300 bg-white hover:border-primary-300 hover:bg-gray-50'
            }`}
          >
            <Upload
              className={`w-12 h-12 mx-auto mb-4 ${
                isDragging ? 'text-primary-500' : 'text-gray-400'
              }`}
            />
            <p className="text-lg font-medium text-gray-700 mb-1">
              PDFファイルをドラッグ＆ドロップ
            </p>
            <p className="text-sm text-gray-500">
              またはクリックしてファイルを選択（複数可・200〜500件対応）
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && handleFiles(e.target.files)}
            />
          </div>

          {/* File list */}
          {files.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200">
              <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">
                  選択済みファイル ({files.length}件)
                </h3>
                <button
                  onClick={() => setFiles([])}
                  className="text-sm text-red-500 hover:text-red-700"
                >
                  すべてクリア
                </button>
              </div>
              <div className="max-h-80 overflow-auto divide-y divide-gray-100">
                {files.map((file, i) => (
                  <div
                    key={`${file.name}-${i}`}
                    className="flex items-center justify-between px-6 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="w-4 h-4 text-red-500 shrink-0" />
                      <span className="text-sm text-gray-700 truncate">{file.name}</span>
                      <span className="text-xs text-gray-400">
                        {(file.size / 1024).toFixed(0)} KB
                      </span>
                    </div>
                    <button
                      onClick={() => removeFile(i)}
                      className="p-1 text-gray-400 hover:text-red-500"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3">
                <button
                  onClick={() => setFiles([])}
                  className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg"
                >
                  キャンセル
                </button>
                <button
                  onClick={handleSubmit}
                  className="px-6 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
                >
                  変換開始 ({files.length}件)
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
