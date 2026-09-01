import clsx from "clsx";

interface SliderProps {
  min: number;
  max: number;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  "aria-label": string;
  className?: string;
}

const thumb = {
  webkit: [
    "[&::-webkit-slider-thumb]:appearance-none",
    "[&::-webkit-slider-thumb]:size-5",
    "[&::-webkit-slider-thumb]:rounded-full",
    "[&::-webkit-slider-thumb]:bg-white",
    "[&::-webkit-slider-thumb]:shadow-md",
  ].join(" "),
  moz: [
    "[&::-moz-range-thumb]:appearance-none",
    "[&::-moz-range-thumb]:size-5",
    "[&::-moz-range-thumb]:rounded-full",
    "[&::-moz-range-thumb]:border-0",
    "[&::-moz-range-thumb]:bg-white",
  ].join(" "),
};

export function Slider({ min, max, value, onChange, className, ...props }: SliderProps) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <div className={clsx("rounded-lg outline-none focus-within:ring-2 focus-within:ring-[color-mix(in_srgb,var(--accent)_25%,transparent)]", className)}>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={clsx(
          "h-1.5 w-full cursor-pointer appearance-none rounded-full outline-none",
          thumb.webkit,
          thumb.moz,
        )}
        style={{
          background: `linear-gradient(90deg, var(--accent) ${pct}%, color-mix(in srgb, var(--text-primary) 10%, transparent) ${pct}%)`,
        }}
        {...props}
      />
    </div>
  );
}
