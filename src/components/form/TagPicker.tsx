import clsx from "clsx";

interface TagPickerProps<T extends string> {
  options: { value: T; label: string }[];
  selected: T[];
  onChange: (next: T[]) => void;
  className?: string;
}

export function TagPicker<T extends string>({
  options,
  selected,
  onChange,
  className,
}: TagPickerProps<T>) {
  const toggle = (value: T) => {
    onChange(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value],
    );
  };

  return (
    <div className={clsx("flex flex-wrap gap-2", className)}>
      {options.map((option) => {
        const active = selected.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(option.value)}
            className={clsx(
              "cursor-pointer rounded-full border px-3 py-1 text-xs transition duration-150",
              active
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface-muted text-secondary hover:text-primary",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
