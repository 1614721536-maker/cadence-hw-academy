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
  labelPos?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  labelX?: number;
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
  labelPos = 'top-left',
  labelX,
}) => {
  if (!show && !active) {
    return <rect data-zone-box="true" x={x} y={y} width={w} height={h} rx={9} fill="transparent" stroke="none" />;
  }
  const isRight = labelPos.endsWith('right');
  const isBottom = labelPos.startsWith('bottom');
  const tx = labelX ?? (isRight ? x + w - 8 : x + 8);
  const ty = isBottom ? y + h - 8 : y + 14;
  return (
    <g data-zone-box="true">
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
        x={tx}
        y={ty}
        textAnchor={isRight && labelX === undefined ? 'end' : 'start'}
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
