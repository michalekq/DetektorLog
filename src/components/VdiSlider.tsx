import { useEffect, useRef } from 'react';

/**
 * Colorful VDI slider: gradient track (steel → orange → gold → emerald → blue),
 * thick bar, large elegant thumb. Value shown by the parent.
 */
export function VdiSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const fillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (fillRef.current) {
      fillRef.current.style.setProperty('--vdi-pos', `${value}%`);
    }
  }, [value]);

  return (
    <div className="vdi-slider-wrap">
      <div className="vdi-track">
        <div ref={fillRef} className="vdi-thumb" style={{ left: `${value}%` }} />
      </div>
      <input
        type="range"
        min={0}
        max={99}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="vdi-input"
        aria-label="VDI od 0 do 99"
      />
    </div>
  );
}
