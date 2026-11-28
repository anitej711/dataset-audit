import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import scrollama from "scrollama";
import { ChartBox, StaticRender, type Size } from "../charts/core";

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
  title: ReactNode;
  body: ReactNode;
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
            <h3>{s.title}</h3>
            <div>{s.body}</div>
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
              <h3 className="step__title">{s.title}</h3>
              <div className="step__body">{s.body}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
