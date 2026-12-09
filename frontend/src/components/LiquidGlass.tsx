import {
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

export function LiquidSvgFilter() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute h-0 w-0 overflow-hidden"
    >
      <defs>
        <filter id="liquid-glass-refract" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.012"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feGaussianBlur in="noise" stdDeviation="1.5" result="softNoise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="softNoise"
            scale="3"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}

function usePointerSpecular() {
  const handlePointerMove = useCallback((e: PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100;
    const y = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 100;
    e.currentTarget.style.setProperty("--mx", `${x.toFixed(1)}%`);
    e.currentTarget.style.setProperty("--my", `${y.toFixed(1)}%`);
  }, []);

  return handlePointerMove;
}

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  elevated?: boolean;
}

/**
 * Single-container optical glass card so layout utilities (flex/grid/gap/space-y)
 * passed via className apply directly to children with zero wrapper interference.
 */
export function GlassCard({
  children,
  className = "",
  elevated = false,
  onPointerMove,
  ...rest
}: GlassCardProps) {
  const trackSpecular = usePointerSpecular();

  return (
    <div
      onPointerMove={(e) => {
        trackSpecular(e);
        onPointerMove?.(e);
      }}
      className={`${
        elevated ? "liquid-glass-elevated" : "liquid-glass"
      } liquid-rim liquid-sheen rounded-[30px] transition-shadow duration-300 ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
  children: ReactNode;
}

export function GlassButton({
  variant = "secondary",
  size = "md",
  className = "",
  children,
  onPointerMove,
  type = "button",
  ...rest
}: GlassButtonProps) {
  const trackSpecular = usePointerSpecular();

  const sizeClasses =
    size === "sm"
      ? "h-9 px-3.5 text-xs gap-1.5 rounded-full"
      : size === "lg"
      ? "h-11 px-6 text-sm font-medium gap-2 rounded-full"
      : "h-10 px-4 text-sm font-medium gap-2 rounded-full";

  const variantClasses =
    variant === "primary"
      ? "bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] border border-[var(--btn-primary-border)] shadow-[var(--btn-primary-shadow)]"
      : variant === "ghost"
      ? "bg-transparent border border-transparent text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10 hover:text-[var(--text-primary)]"
      : "liquid-glass-subtle text-[var(--text-primary)] shadow-[0_4px_14px_-4px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.6)] hover:bg-white/65 dark:hover:bg-white/14";

  return (
    <button
      type={type}
      onPointerMove={(e) => {
        trackSpecular(e);
        onPointerMove?.(e);
      }}
      className={`inline-flex items-center justify-center whitespace-nowrap select-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 liquid-press liquid-sheen liquid-focus ${sizeClasses} ${variantClasses} ${className}`}
      {...rest}
    >
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </button>
  );
}

export interface GlassTabOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface GlassTabsProps<T extends string> {
  options: GlassTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

export function GlassTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = "",
}: GlassTabsProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  });

  const measure = useCallback(() => {
    const activeEl = tabRefs.current[value];
    if (!activeEl) return;
    setIndicator({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
  }, [measure, options]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    return () => ro.disconnect();
  }, [measure]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-flex items-center p-1 rounded-full glass-well ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute left-0 top-1 bottom-1 rounded-full pointer-events-none transition-[transform,width] duration-350 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
        style={{
          width: `${indicator.width}px`,
          transform: `translateX(${indicator.left}px)`,
          background: "var(--lens-bg)",
          boxShadow: "var(--lens-shadow)",
          border: "1px solid var(--glass-border)",
        }}
      />

      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              tabRefs.current[opt.value] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`relative z-10 inline-flex items-center justify-center gap-2 px-5 py-1.5 text-sm font-medium rounded-full cursor-pointer select-none transition-colors duration-200 liquid-focus ${
              active
                ? "text-[var(--text-primary)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function GlassBadge({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium liquid-glass-subtle text-[var(--text-secondary)] ${className}`}
    >
      {children}
    </span>
  );
}
