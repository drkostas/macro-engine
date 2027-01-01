/** The pieces that every page is made of. None of them draws a box around its content. */

/** A part of a page with its own heading. */
export function Part({
  title,
  under,
  action,
  children,
  className = "",
  ...rest
}: {
  title: React.ReactNode;
  under?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, "title">) {
  return (
    <section className={className} {...rest}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h2 className="part flex items-center gap-1.5">{title}</h2>
          {under && <div className="mt-1.5 max-w-[66ch] text-soft">{under}</div>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export interface Fact {
  name: string;
  value: React.ReactNode;
  /** The unit behind the number, in smaller letters. */
  unit?: string;
  /** A short word under the number. */
  under?: React.ReactNode;
}

/** A few numbers beside each other, each under its name. */
export function Facts({ facts, className = "", ...rest }: { facts: Fact[]; className?: string } & React.HTMLAttributes<HTMLDListElement>) {
  return (
    <dl className={`flex flex-wrap gap-x-10 gap-y-5 ${className}`} {...rest}>
      {facts.map((f) => (
        <div key={f.name}>
          <dt className="text-[15px] text-soft">{f.name}</dt>
          <dd className="big text-[22px]">
            {f.value}
            {f.unit && <span className="ml-[0.3em] text-[16px] font-[500]">{f.unit}</span>}
          </dd>
          {f.under && <dd className="text-[15px] text-soft tnum">{f.under}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** One thing of a few. */
export function Choice<T extends string | number>({
  options,
  value,
  onChange,
  name,
}: {
  options: ReadonlyArray<{ key: T; label: string }>;
  value: T;
  onChange: (key: T) => void;
  name: string;
}) {
  return (
    <div role="group" aria-label={name} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={() => onChange(o.key)}
          aria-pressed={o.key === value}
          data-active={o.key === value ? "true" : "false"}
          className="chip"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A line that opens what belongs to it. */
export function Fold({
  title,
  aside,
  open,
  onToggle,
  children,
}: {
  title: React.ReactNode;
  aside?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-[52px] w-full items-center justify-between gap-4 text-left">
        <span className="font-[650]">{title}</span>
        <span className="flex items-center gap-4 text-soft">
          {aside}
          <Arrow down={open} />
        </span>
      </button>
      {open && <div className="pb-5 pt-1">{children}</div>}
    </>
  );
}

export function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className={`flex-none ${down ? "rotate-90" : ""}`}>
      <path d="M4 1.5L9.5 7L4 12.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Less or more, in a round button. */
export function Round({ sign, quiet, ...rest }: { sign: "less" | "more"; quiet?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`round ${quiet ? "less-loud" : ""}`} {...rest}>
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <path d={sign === "less" ? "M2 11h18" : "M2 11h18M11 2v18"} stroke="currentColor" strokeWidth={quiet ? 2.6 : 3.4} strokeLinecap="round" />
      </svg>
    </button>
  );
}

/** A slider with its name and its number over it. */
export function Slider({
  name,
  shown,
  label = name,
  ...rest
}: { name: string; shown: React.ReactNode; label?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-2.5 flex items-center justify-between gap-4">
        <span>{name}</span>
        <span className="font-[650] tnum">{shown}</span>
      </span>
      <input type="range" aria-label={label} {...rest} />
    </label>
  );
}

/** The word that comes after something was pressed. */
export function Answer({ tone, children }: { tone: "success" | "error"; children: React.ReactNode }) {
  return (
    <p role="status" className={`note mt-4 ${tone === "success" ? "good" : "alarm"}`}>
      {children}
    </p>
  );
}
