"use client";

// DesignCountSlider — "Number of versions" on Create from URL and every Custom
// Creation form. The value rides in the generate payload as `variations`;
// generateCustomCreative sends it DESIGNS_PER_REQUEST at a time.
//
// A slider rather than a list for the same reason Magic Studio's Variations
// control is one: thirty options is a menu you scroll, and dragging reaches any
// of them in one gesture. Same 1–MAX range, same look.

import {
  DESIGNS_PER_REQUEST,
  MAX_DESIGN_COUNT,
} from "@/(lib)/design/creativeEngine";

/**
 * @param {object} props
 * @param {number} props.value The chosen count.
 * @param {(count: number) => void} props.onChange
 * @param {boolean} [props.disabled] While a generation is running.
 * @param {string} [props.className]
 * @param {string} [props.accentClass] The form's own colour as a Tailwind
 *   `accent-*` class, matching its Generate button. Pass it as a full literal
 *   ("accent-violet-600") so Tailwind sees it in the form's source.
 */
export default function DesignCountSlider({
  value,
  onChange,
  disabled = false,
  className = "",
  accentClass = "accent-blue-600",
}) {
  const requests = Math.ceil(value / DESIGNS_PER_REQUEST);

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor="design-count"
          className="text-xs font-semibold text-gray-700"
        >
          Number of versions
        </label>
        <span className="text-sm font-semibold tabular-nums text-gray-900">
          {value}
        </span>
      </div>

      <input
        id="design-count"
        type="range"
        min={1}
        max={MAX_DESIGN_COUNT}
        step={1}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className={`w-full cursor-pointer ${accentClass} disabled:cursor-not-allowed disabled:opacity-50`}
      />

      <div className="flex justify-between text-[10px] tabular-nums text-gray-400">
        <span>1</span>
        <span>
          {requests > 1
            ? `Made ${DESIGNS_PER_REQUEST} at a time`
            : value === 1
              ? "One design"
              : `${value} designs at once`}
        </span>
        <span>{MAX_DESIGN_COUNT}</span>
      </div>
    </div>
  );
}
