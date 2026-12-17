import React from 'react';

interface ZoneBoxProps {
  show: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  color: string;
  active?: boolean;
}

/**
 * Clickable dashed subsystem overlay box shared by all 12 composite SVGs.
 * Even when hidden in blind-read mode, keeps a transparent hit-area rect so
 * clicking anywhere inside a module region spotlights it without pixel-hunting.
 */
export const ZoneBox: React.FC<ZoneBoxProps> = ({
  show,
  x,
  y,
  w,
  h,
  label,
  color,
  active = false,
}) => {
  if (!show && !active) {
    return <rect x={x} y={y} width={w} height={h} rx={9} fill="transparent" stroke="none" />;
  }
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={9}
        fill={color}
        fillOpacity={active ? 0.1 : 0.04}
        stroke={color}
        strokeWidth={active ? 2 : 1.2}
        strokeDasharray={active ? undefined : '6 4'}
        strokeOpacity={active ? 0.9 : 0.55}
      />
      <text
        x={x + 8}
        y={y + 14}
        fill={color}
        fontSize={9.5}
        fontFamily="var(--font-mono)"
        fontWeight={700}
        pointerEvents="none"
      >
        {label}
      </text>
    </g>
  );
};
