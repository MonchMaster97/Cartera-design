export function ScoreBar({ score, width = 44 }: { score: number; width?: number }) {
  const pctWidth = Math.max(0, Math.min(100, score));
  return (
    <span className="inline-flex items-center gap-2 tnum" title={`Score ${score.toFixed(1)} sobre 100`}>
      <span className="font-mono text-[12.5px] text-ink w-7 text-right">{score.toFixed(0)}</span>
      <span
        className="inline-block h-1.5 bg-hair relative overflow-hidden"
        style={{ width }}
        aria-hidden
      >
        <span
          className={`absolute inset-y-0 left-0 ${score >= 70 ? "bg-cheap" : score >= 40 ? "bg-brass" : "bg-rich"}`}
          style={{ width: `${pctWidth}%` }}
        />
      </span>
    </span>
  );
}
