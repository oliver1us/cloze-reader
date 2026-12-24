import React from 'react';

export interface SliderStep<T extends string> {
  value: T;
  shortLabel: string;
  badgeLabel: string;
}

interface SteppedSliderProps<T extends string> {
  id: string;
  label: string;
  value: T;
  steps: readonly SliderStep<T>[];
  onChange: (next: T) => void;
}

export function SteppedSlider<T extends string>({
  id,
  label,
  value,
  steps,
  onChange,
}: SteppedSliderProps<T>): React.ReactElement {
  const foundIndex = steps.findIndex((s) => s.value === value);
  const activeIndex = foundIndex >= 0 ? foundIndex : 0;
  const maxIndex = Math.max(1, steps.length - 1);
  const fillPercent = (activeIndex / maxIndex) * 100;
  const activeStep = steps[activeIndex] ?? steps[0];

  return (
    <div className="setting-field stepped-slider">
      <div className="stepped-slider__header">
        <label htmlFor={id} className="stepped-slider__label">
          {label}
        </label>
        <span className="stepped-slider__badge" aria-live="polite">
          {activeStep.badgeLabel}
        </span>
      </div>

      <div className="stepped-slider__control">
        <div className="stepped-slider__rail" aria-hidden="true">
          <div
            className="stepped-slider__fill"
            style={{ width: `${fillPercent}%` }}
          />
          {steps.map((step, idx) => {
            const pct = (idx / maxIndex) * 100;
            const isFilled = idx <= activeIndex;
            const isCurrent = idx === activeIndex;
            return (
              <span
                key={step.value}
                className={`stepped-slider__node ${isFilled ? 'is-filled' : ''} ${
                  isCurrent ? 'is-current' : ''
                }`}
                style={{ left: `${pct}%` }}
              />
            );
          })}
        </div>

        <input
          id={id}
          type="range"
          className="stepped-slider__input"
          min={0}
          max={maxIndex}
          step={1}
          value={activeIndex}
          aria-valuetext={activeStep.badgeLabel}
          onChange={(e) => {
            const nextIdx = Number(e.target.value);
            const target = steps[nextIdx];
            if (target && target.value !== value) {
              onChange(target.value);
            }
          }}
        />
      </div>

      <div className="stepped-slider__ticks" role="group" aria-label={`${label}: niveles`}>
        {steps.map((step, idx) => {
          const isCurrent = idx === activeIndex;
          const isPassed = idx < activeIndex;
          return (
            <button
              key={step.value}
              type="button"
              className={`stepped-slider__tick ${isCurrent ? 'is-active' : ''} ${
                isPassed ? 'is-passed' : ''
              }`}
              onClick={() => {
                if (step.value !== value) {
                  onChange(step.value);
                }
              }}
              aria-pressed={isCurrent}
            >
              {step.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
