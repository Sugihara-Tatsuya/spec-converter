import { useState, useEffect } from 'react';
import { getSettings, saveSettings, getUserProfile, saveUserProfile } from '../store/db';
import type { AppSettings, UserProfile, UserRole } from '../types/schema';
import { Save, Eye, EyeOff, CheckCircle } from 'lucide-react';

export default function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getSettings().then(setSettings);
    getUserProfile().then(setProfile);
  }, []);

  const handleSave = async () => {
    if (!settings || !profile) return;
    await saveSettings(settings);
    await saveUserProfile(profile);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (!settings || !profile) return null;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">設定</h2>
        <button
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
        >
          {saved ? (
            <>
              <CheckCircle className="w-4 h-4" /> 保存しました
            </>
          ) : (
            <>
              <Save className="w-4 h-4" /> 設定を保存
            </>
          )}
        </button>
      </div>

      {/* User Profile */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">ユーザー情報</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ユーザー名</label>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ロール</label>
            <select
              value={profile.role}
              onChange={(e) => setProfile({ ...profile, role: e.target.value as UserRole })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="input_staff">入力担当</option>
              <option value="nutritionist">栄養士</option>
              <option value="admin">本社管理者</option>
            </select>
          </div>
        </div>
      </div>

      {/* API Settings */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">AI設定</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              API Key <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={settings.api_key}
                onChange={(e) => setSettings({ ...settings, api_key: e.target.value })}
                placeholder="sk-ant-..."
                className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              Anthropic APIキー。ブラウザのローカルストレージに保存されます。
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">AIモデル</label>
            <select
              value={settings.ai_model}
              onChange={(e) => setSettings({ ...settings, ai_model: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="claude-sonnet-4-20250514">Claude Sonnet 4 (推奨)</option>
              <option value="claude-opus-4-20250514">Claude Opus 4</option>
              <option value="claude-haiku-4-20250514">Claude Haiku 4</option>
            </select>
          </div>
        </div>
      </div>

      {/* Processing Settings */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">処理設定</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              信頼度閾値
            </label>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0.5}
                max={1.0}
                step={0.05}
                value={settings.confidence_threshold}
                onChange={(e) =>
                  setSettings({ ...settings, confidence_threshold: parseFloat(e.target.value) })
                }
                className="flex-1"
              />
              <span className="text-sm font-mono text-gray-700 w-12 text-right">
                {(settings.confidence_threshold * 100).toFixed(0)}%
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              この値以下の項目を「要確認」として警告表示
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              同時処理数
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={settings.concurrent_limit}
              onChange={(e) =>
                setSettings({ ...settings, concurrent_limit: parseInt(e.target.value) || 5 })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>
      </div>

      {/* Retention Settings */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">保存期間設定</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              元PDF保持期間（日）
            </label>
            <input
              type="number"
              min={1}
              value={settings.retention_days_pdf}
              onChange={(e) =>
                setSettings({ ...settings, retention_days_pdf: parseInt(e.target.value) || 90 })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              JSON保持期間（日）
            </label>
            <input
              type="number"
              min={1}
              value={settings.retention_days_json}
              onChange={(e) =>
                setSettings({ ...settings, retention_days_json: parseInt(e.target.value) || 180 })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              監査ログ保持期間（日）
            </label>
            <input
              type="number"
              min={1}
              value={settings.retention_days_log}
              onChange={(e) =>
                setSettings({ ...settings, retention_days_log: parseInt(e.target.value) || 365 })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>
      </div>

      {/* Notification */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">通知設定</h3>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">通知先メールアドレス</label>
          <input
            type="email"
            value={settings.notification_email}
            onChange={(e) => setSettings({ ...settings, notification_email: e.target.value })}
            placeholder="admin@example.com"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <p className="text-xs text-gray-400 mt-1">
            ※ GitHub Pages版では通知機能は参考設定です
          </p>
        </div>
      </div>
    </div>
  );
}
