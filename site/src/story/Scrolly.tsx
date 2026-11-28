import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import scrollama from "scrollama";
import { ChartBox, StaticRender, type Size } from "../charts/core";
import { Count } from "../anim/react";

/** Which step's top has crossed the trigger line (60% down the viewport). */
export function useSteps(count: number) {
  const [active, setActive] = useState(0);
  const els = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const steps = els.current.slice(0, count).filter((e): e is HTMLElement => e !== null);
    if (steps.length === 0) return;
    const s = scrollama();
    s.setup({ step: steps, offset: 0.6 }).onStepEnter(({ index }) => setActive(index));
    return () => s.destroy();
  }, [count]);

  const ref = (i: number) => (el: HTMLElement | null) => {
    els.current[i] = el;
  };
  return { active: Math.min(active, Math.max(0, count - 1)), ref };
}

export { StaticRender };

export interface StepDef<K extends string = string> {
  key: K;
  /** Short label above the step (the heading in older chapters). */
  title: ReactNode;
  /** Older chapters: free text. */
  body?: ReactNode;
  /** Plain-language chapters: one big number (counts up), one plain sentence, and the precise detail tucked away. */
  big?: { value: number; format: (n: number) => string; unit: ReactNode; tone?: "club" | "league"; from?: number };
  plain?: ReactNode;
  nerd?: ReactNode;
}

/** The same big number / plain sentence / "For the stats-minded" block, outside a scroll story (the extras). */
export function Lead(props: Omit<StepDef, "key">) {
  return (
    <div className="card lead">
      <StepContent s={{ key: "lead", ...props }} />
    </div>
  );
}

function StepContent({ s }: { s: StepDef }) {
  if (!s.big && !s.plain)
    return (
      <>
        <h3 className="step__title">{s.title}</h3>
        <div className="step__body">{s.body}</div>
      </>
    );
  return (
    <>
      <h3 className="step__kicker">{s.title}</h3>
      {s.big && (
        <p className={`big big--${s.big.tone ?? "club"}`}>
          <Count value={s.big.value} format={s.big.format} from={s.big.from} /> <span className="big__unit">{s.big.unit}</span>
        </p>
      )}
      {s.plain && <p className="step__plain">{s.plain}</p>}
      {s.body && <div className="step__body">{s.body}</div>}
      {s.nerd && (
        <details className="nerd">
          <summary>For the stats-minded</summary>
          <div className="nerd__body">{s.nerd}</div>
        </details>
      )}
    </>
  );
}

/**
 * Sticky graphic + scrolling steps. The graphic redraws for the active step; every number in the chart is also in
 * the step text, so the story reads the same without the chart.
 */
export function Scrolly<K extends string>({
  steps,
  label,
  legend,
  render,
}: {
  steps: StepDef<K>[];
  /** Short description of the chart for screen readers. */
  label: string;
  /** Called with the active step's key. */
  legend?: (step: K) => ReactNode;
  render: (step: K, size: Size) => ReactNode;
}) {
  const { active, ref } = useSteps(steps.length);
  const fixed = useContext(StaticRender);
  const key = steps[active]!.key;
  if (fixed)
    return (
      <div className="scrolly">
        {steps.map((s) => (
          <figure key={s.key} data-step={s.key}>
            {legend?.(s.key)}
            <svg width={fixed.width} height={fixed.height} role="img" aria-label={label}>
              {render(s.key, fixed)}
            </svg>
            <StepContent s={s} />
          </figure>
        ))}
      </div>
    );
  return (
    <div className="scrolly">
      <figure className="scrolly__graphic">
        <div className="scrolly__frame">
          {legend && <div className="scrolly__legend">{legend(key)}</div>}
          <ChartBox label={label}>{(size) => render(key, size)}</ChartBox>
          {steps.length > 1 && (
            <ol className="scrolly__dots" aria-hidden="true">
              {steps.map((s, i) => (
                <li key={s.key} className={i === active ? "is-active" : undefined} />
              ))}
            </ol>
          )}
        </div>
      </figure>
      <div className="scrolly__steps">
        {steps.map((s, i) => (
          <div key={s.key} ref={ref(i)} className={`step${i === active ? " is-active" : ""}`}>
            <div className="step__card">
              <StepContent s={s} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
