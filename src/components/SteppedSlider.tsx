import React from 'react';
import { useLanguage } from '../i18n';

export interface SliderStep<T extends string> {
  value: T;
  pixels: number;
}

interface SteppedSliderProps<T extends string> {
  id: string;
  label: string;
  value: T;
  steps: readonly [SliderStep<T>, ...SliderStep<T>[]];
  onChange: (next: T) => void;
}

export function SteppedSlider<T extends string>({
  id,
  label,
  value,
  steps,
  onChange,
}: SteppedSliderProps<T>): React.ReactElement {
  const { t } = useLanguage();
  const foundIndex = steps.findIndex((s) => s.value === value);
  const activeIndex = foundIndex >= 0 ? foundIndex : 0;
  const maxIndex = steps.length - 1;
  const activeStep = steps[activeIndex] ?? steps[0];

  return (
    <div className="stepped-slider">
      <button type="button" aria-label={`${t.decrease} ${label.toLowerCase()}`}
        disabled={activeIndex === 0} onClick={() => onChange(steps[activeIndex - 1].value)}>−</button>
      <div>
        <label htmlFor={id}>{label}</label>
        <output aria-live="polite">{activeStep.pixels} px</output>
      </div>
      <button type="button" aria-label={`${t.increase} ${label.toLowerCase()}`}
        disabled={activeIndex === maxIndex} onClick={() => onChange(steps[activeIndex + 1].value)}>+</button>
      <input id={id} type="range" min={0} max={maxIndex} value={activeIndex}
        aria-valuetext={`${activeStep.pixels} px`}
        onChange={(e) => onChange(steps[Number(e.target.value)].value)} />
    </div>
  );
}
