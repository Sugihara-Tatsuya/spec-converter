import { confidenceColor, confidenceBg } from '../utils/helpers';

export default function ConfidenceBadge({ value }: { value: number }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium ${confidenceColor(value)} ${confidenceBg(value)}`}
    >
      {(value * 100).toFixed(0)}%
    </span>
  );
}
