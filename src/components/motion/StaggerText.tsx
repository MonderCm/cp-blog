interface StaggerTextProps {
  text: string;
  className?: string;
  /** 每字动画间隔(秒)。 */
  delay?: number;
  /** 首字起始延迟(秒)。 */
  startDelay?: number;
}

/** 逐字上浮文本:外层 span 保持可换行,读屏只读 aria-label 整句。 */
export function StaggerText({
  text,
  className,
  delay = 0.045,
  startDelay = 0,
}: StaggerTextProps) {
  return (
    <span aria-label={text} className={className}>
      {Array.from(text).map((char, index) => (
        <span
          key={`${index}-${char}`}
          aria-hidden
          className="stagger-char"
          style={{ animationDelay: `${startDelay + index * delay}s` }}
        >
          {char === " " ? String.fromCharCode(160) : char}
        </span>
      ))}
    </span>
  );
}
