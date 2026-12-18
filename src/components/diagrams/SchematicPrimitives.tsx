import React from 'react';

/**
 * Reusable IEEE / IEC standard electronic schematic SVG primitives.
 * All coordinates are exact pin-aligned so wires connect cleanly with zero gaps.
 */

export const WIRE = 'var(--text)';
export const PWR = 'var(--amber)';
export const GND_COL = 'var(--green)';
export const SIG = 'var(--accent)';
export const WARN = 'var(--red)';
export const MUTED = 'var(--muted)';
export const PANEL = 'var(--panel)';
export const ELEV = 'var(--elevated)';

/** Solid schematic junction dot */
export const Dot: React.FC<{ x: number; y: number; color?: string }> = ({
  x,
  y,
  color = WIRE,
}) => <circle cx={x} cy={y} r={3.2} fill={color} />;

/** Power rail flag (bar + label above) */
export const Vcc: React.FC<{ x: number; y: number; label: string; color?: string }> = ({
  x,
  y,
  label,
  color = PWR,
}) => (
  <g>
    <line x1={x} y1={y} x2={x} y2={y - 12} stroke={color} strokeWidth={2} />
    <line x1={x - 10} y1={y - 12} x2={x + 10} y2={y - 12} stroke={color} strokeWidth={2.4} />
    <text
      x={x}
      y={y - 17}
      textAnchor="middle"
      fill={color}
      fontSize={10.5}
      fontFamily="var(--font-mono)"
      fontWeight={700}
    >
      {label}
    </text>
  </g>
);

/** Standard 3-bar Earth / GND symbol */
export const Gnd: React.FC<{ x: number; y: number; label?: string; color?: string }> = ({
  x,
  y,
  label,
  color = GND_COL,
}) => (
  <g>
    <line x1={x} y1={y} x2={x} y2={y + 10} stroke={color} strokeWidth={2} />
    <line x1={x - 11} y1={y + 10} x2={x + 11} y2={y + 10} stroke={color} strokeWidth={2} />
    <line x1={x - 7} y1={y + 15} x2={x + 7} y2={y + 15} stroke={color} strokeWidth={1.8} />
    <line x1={x - 3} y1={y + 20} x2={x + 3} y2={y + 20} stroke={color} strokeWidth={1.6} />
    {label && (
      <text
        x={x}
        y={y + 32}
        textAnchor="middle"
        fill={color}
        fontSize={9.5}
        fontFamily="var(--font-mono)"
        fontWeight={700}
      >
        {label}
      </text>
    )}
  </g>
);

/** Horizontal IEEE zig-zag resistor centered at (cx, cy), spans cx-22 to cx+22 */
export const ResH: React.FC<{
  cx: number;
  cy: number;
  refDes?: string;
  val?: string;
  labelBelow?: boolean;
  color?: string;
}> = ({ cx, cy, refDes, val, labelBelow = false, color = SIG }) => (
  <g data-schematic-part={refDes || undefined}>
    <rect x={cx - 22} y={cy - 10} width={44} height={20} fill="transparent" stroke="none" />
    <path
      d={`M ${cx - 22} ${cy} L ${cx - 17} ${cy} L ${cx - 14} ${cy - 7} L ${cx - 8} ${cy + 7} L ${cx - 2} ${cy - 7} L ${cx + 4} ${cy + 7} L ${cx + 10} ${cy - 7} L ${cx + 15} ${cy + 7} L ${cx + 18} ${cy} L ${cx + 22} ${cy}`}
      fill="none"
      stroke={color}
      strokeWidth={1.9}
      strokeLinejoin="round"
    />
    {refDes && (
      <text
        x={cx}
        y={labelBelow ? cy + 20 : cy - 12}
        textAnchor="middle"
        fill={WIRE}
        fontSize={9.5}
        fontFamily="var(--font-mono)"
        fontWeight={700}
      >
        {refDes}
      </text>
    )}
    {val && (
      <text
        className="svg-part-val"
        x={cx}
        y={labelBelow ? cy + 31 : cy + 20}
        textAnchor="middle"
        fill={color}
        fontSize={9.5}
        fontFamily="var(--font-mono)"
      >
        {val}
      </text>
    )}
  </g>
);

/** Vertical IEEE zig-zag resistor centered at (cx, cy), spans cy-22 to cy+22 */
export const ResV: React.FC<{
  cx: number;
  cy: number;
  refDes?: string;
  val?: string;
  labelLeft?: boolean;
  color?: string;
}> = ({ cx, cy, refDes, val, labelLeft = false, color = SIG }) => {
  const tx = labelLeft ? cx - 12 : cx + 12;
  const anchor = labelLeft ? 'end' : 'start';
  return (
    <g data-schematic-part={refDes || undefined}>
      <rect x={cx - 10} y={cy - 22} width={20} height={44} fill="transparent" stroke="none" />
      <path
        d={`M ${cx} ${cy - 22} L ${cx} ${cy - 17} L ${cx - 7} ${cy - 14} L ${cx + 7} ${cy - 8} L ${cx - 7} ${cy - 2} L ${cx + 7} ${cy + 4} L ${cx - 7} ${cy + 10} L ${cx + 7} ${cy + 15} L ${cx} ${cy + 18} L ${cx} ${cy + 22}`}
        fill="none"
        stroke={color}
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
      {refDes && (
        <text
          x={tx}
          y={cy - 3}
          textAnchor={anchor}
          fill={WIRE}
          fontSize={9.5}
          fontFamily="var(--font-mono)"
          fontWeight={700}
        >
          {refDes}
        </text>
      )}
      {val && (
        <text
          className="svg-part-val"
          x={tx}
          y={cy + 9}
          textAnchor={anchor}
          fill={color}
          fontSize={9.5}
          fontFamily="var(--font-mono)"
        >
          {val}
        </text>
      )}
    </g>
  );
};

/** Vertical capacitor centered at (cx, cy), spans cy-16 to cy+16 */
export const CapV: React.FC<{
  cx: number;
  cy: number;
  refDes?: string;
  val?: string;
  polarized?: boolean;
  labelLeft?: boolean;
  color?: string;
}> = ({ cx, cy, refDes, val, polarized = false, labelLeft = false, color = GND_COL }) => {
  const tx = labelLeft ? cx - 15 : cx + 15;
  const anchor = labelLeft ? 'end' : 'start';
  return (
    <g data-schematic-part={refDes || undefined}>
      <rect x={cx - 12} y={cy - 16} width={24} height={32} fill="transparent" stroke="none" />
      <line x1={cx} y1={cy - 16} x2={cx} y2={cy - 4} stroke={WIRE} strokeWidth={1.8} />
      <line x1={cx - 11} y1={cy - 4} x2={cx + 11} y2={cy - 4} stroke={color} strokeWidth={2.5} />
      {polarized ? (
        <>
          <path
            d={`M ${cx - 11} ${cy + 6} Q ${cx} ${cy + 1} ${cx + 11} ${cy + 6}`}
            fill="none"
            stroke={color}
            strokeWidth={2.5}
          />
          <text x={cx - 13} y={cy - 7} fill={PWR} fontSize={10} fontWeight={700}>+</text>
        </>
      ) : (
        <line x1={cx - 11} y1={cy + 4} x2={cx + 11} y2={cy + 4} stroke={color} strokeWidth={2.5} />
      )}
      <line x1={cx} y1={cy + 4} x2={cx} y2={cy + 16} stroke={WIRE} strokeWidth={1.8} />
      {refDes && (
        <text x={tx} y={cy - 2} textAnchor={anchor} fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>
          {refDes}
        </text>
      )}
      {val && (
        <text className="svg-part-val" x={tx} y={cy + 10} textAnchor={anchor} fill={color} fontSize={9.5} fontFamily="var(--font-mono)">
          {val}
        </text>
      )}
    </g>
  );
};

/** Horizontal capacitor centered at (cx, cy), spans cx-16 to cx+16 */
export const CapH: React.FC<{
  cx: number;
  cy: number;
  refDes?: string;
  val?: string;
  color?: string;
}> = ({ cx, cy, refDes, val, color = GND_COL }) => (
  <g data-schematic-part={refDes || undefined}>
    <rect x={cx - 16} y={cy - 12} width={32} height={24} fill="transparent" stroke="none" />
    <line x1={cx - 16} y1={cy} x2={cx - 4} y2={cy} stroke={WIRE} strokeWidth={1.8} />
    <line x1={cx - 4} y1={cy - 11} x2={cx - 4} y2={cy + 11} stroke={color} strokeWidth={2.5} />
    <line x1={cx + 4} y1={cy - 11} x2={cx + 4} y2={cy + 11} stroke={color} strokeWidth={2.5} />
    <line x1={cx + 4} y1={cy} x2={cx + 16} y2={cy} stroke={WIRE} strokeWidth={1.8} />
    {refDes && (
      <text x={cx} y={cy - 15} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>
        {refDes}
      </text>
    )}
    {val && (
      <text className="svg-part-val" x={cx} y={cy + 22} textAnchor="middle" fill={color} fontSize={9.5} fontFamily="var(--font-mono)">
        {val}
      </text>
    )}
  </g>
);

/** Horizontal shielded power inductor centered at (cx, cy), spans cx-26 to cx+26 */
export const InductorH: React.FC<{
  cx: number;
  cy: number;
  refDes?: string;
  val?: string;
  core?: boolean;
}> = ({ cx, cy, refDes, val, core = true }) => (
  <g data-schematic-part={refDes || undefined}>
    <rect x={cx - 26} y={cy - 12} width={52} height={22} fill="transparent" stroke="none" />
    <path
      d={`M ${cx - 26} ${cy} L ${cx - 20} ${cy} A 5 6 0 0 1 ${cx - 10} ${cy} A 5 6 0 0 1 ${cx} ${cy} A 5 6 0 0 1 ${cx + 10} ${cy} A 5 6 0 0 1 ${cx + 20} ${cy} L ${cx + 26} ${cy}`}
      fill="none"
      stroke={PWR}
      strokeWidth={2.1}
    />
    {core && (
      <line x1={cx - 20} y1={cy - 10} x2={cx + 20} y2={cy - 10} stroke={PWR} strokeWidth={1.6} />
    )}
    {refDes && (
      <text x={cx} y={cy - 15} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>
        {refDes}
      </text>
    )}
    {val && (
      <text className="svg-part-val" x={cx} y={cy + 16} textAnchor="middle" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)">
        {val}
      </text>
    )}
  </g>
);

/** Horizontal Diode centered at (cx, cy), spans cx-18 to cx+18; pointing right by default */
export const DiodeH: React.FC<{
  cx: number;
  cy: number;
  kind?: 'standard' | 'schottky' | 'zener' | 'led';
  reverse?: boolean;
  refDes?: string;
  val?: string;
  color?: string;
}> = ({ cx, cy, kind = 'standard', reverse = false, refDes, val, color = PWR }) => {
  const dir = reverse ? -1 : 1;
  return (
    <g data-schematic-part={refDes || undefined}>
      <rect x={cx - 18} y={cy - 12} width={36} height={24} fill="transparent" stroke="none" />
      <line x1={cx - 18} y1={cy} x2={cx - 8} y2={cy} stroke={WIRE} strokeWidth={1.8} />
      <line x1={cx + 8} y1={cy} x2={cx + 18} y2={cy} stroke={WIRE} strokeWidth={1.8} />
      <polygon
        points={`${cx - 8 * dir},${cy - 8} ${cx - 8 * dir},${cy + 8} ${cx + 8 * dir},${cy}`}
        fill={color}
        fillOpacity={0.28}
        stroke={color}
        strokeWidth={1.8}
      />
      <line x1={cx + 8 * dir} y1={cy - 9} x2={cx + 8 * dir} y2={cy + 9} stroke={color} strokeWidth={2.2} />
      {kind === 'schottky' && (
        <>
          <path d={`M ${cx + 8 * dir} ${cy - 9} L ${cx + 12 * dir} ${cy - 9} L ${cx + 12 * dir} ${cy - 5}`} fill="none" stroke={color} strokeWidth={1.6} />
          <path d={`M ${cx + 8 * dir} ${cy + 9} L ${cx + 4 * dir} ${cy + 9} L ${cx + 4 * dir} ${cy + 5}`} fill="none" stroke={color} strokeWidth={1.6} />
        </>
      )}
      {kind === 'zener' && (
        <>
          <line x1={cx + 8 * dir} y1={cy - 9} x2={cx + 12 * dir} y2={cy - 12} stroke={color} strokeWidth={1.7} />
          <line x1={cx + 8 * dir} y1={cy + 9} x2={cx + 4 * dir} y2={cy + 12} stroke={color} strokeWidth={1.7} />
        </>
      )}
      {kind === 'led' && (
        <g stroke={WARN} strokeWidth={1.4}>
          <line x1={cx - 2} y1={cy - 12} x2={cx + 5} y2={cy - 20} />
          <line x1={cx + 4} y1={cy - 10} x2={cx + 11} y2={cy - 18} />
        </g>
      )}
      {refDes && (
        <text x={cx} y={cy - 14} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>
          {refDes}
        </text>
      )}
      {val && (
        <text className="svg-part-val" x={cx} y={cy + 21} textAnchor="middle" fill={color} fontSize={9.5} fontFamily="var(--font-mono)">
          {val}
        </text>
      )}
    </g>
  );
};

/** Vertical Diode centered at (cx, cy), spans cy-18 to cy+18; pointing UP when up=true (for Zener/freewheel) */
export const DiodeV: React.FC<{
  cx: number;
  cy: number;
  kind?: 'standard' | 'schottky' | 'zener' | 'led' | 'tvs';
  up?: boolean;
  refDes?: string;
  val?: string;
  labelLeft?: boolean;
  color?: string;
}> = ({ cx, cy, kind = 'standard', up = true, refDes, val, labelLeft = false, color = PWR }) => {
  const dir = up ? -1 : 1;
  const tx = labelLeft ? cx - 14 : cx + 14;
  const anchor = labelLeft ? 'end' : 'start';
  return (
    <g data-schematic-part={refDes || undefined}>
      <rect x={cx - 12} y={cy - 18} width={24} height={36} fill="transparent" stroke="none" />
      <line x1={cx} y1={cy - 18} x2={cx} y2={cy - 8} stroke={WIRE} strokeWidth={1.8} />
      <line x1={cx} y1={cy + 8} x2={cx} y2={cy + 18} stroke={WIRE} strokeWidth={1.8} />
      {kind === 'tvs' ? (
        <>
          <polygon points={`${cx - 7},${cy - 11} ${cx + 7},${cy - 11} ${cx},${cy}`} fill={color} fillOpacity={0.28} stroke={color} strokeWidth={1.6} />
          <polygon points={`${cx - 7},${cy + 11} ${cx + 7},${cy + 11} ${cx},${cy}`} fill={color} fillOpacity={0.28} stroke={color} strokeWidth={1.6} />
          <path d={`M ${cx - 10} ${cy - 3} L ${cx - 8} ${cy} L ${cx + 8} ${cy} L ${cx + 10} ${cy + 3}`} fill="none" stroke={color} strokeWidth={1.8} />
        </>
      ) : (
        <>
          <polygon
            points={`${cx - 8},${cy - 8 * dir} ${cx + 8},${cy - 8 * dir} ${cx},${cy + 8 * dir}`}
            fill={color}
            fillOpacity={0.28}
            stroke={color}
            strokeWidth={1.8}
          />
          <line x1={cx - 9} y1={cy + 8 * dir} x2={cx + 9} y2={cy + 8 * dir} stroke={color} strokeWidth={2.2} />
          {kind === 'zener' && (
            <>
              <line x1={cx - 9} y1={cy + 8 * dir} x2={cx - 12} y2={cy + 11 * dir} stroke={color} strokeWidth={1.6} />
              <line x1={cx + 9} y1={cy + 8 * dir} x2={cx + 12} y2={cy + 5 * dir} stroke={color} strokeWidth={1.6} />
            </>
          )}
          {kind === 'led' && (
            <g stroke={WARN} strokeWidth={1.4}>
              <line x1={cx + 11} y1={cy - 4} x2={cx + 18} y2={cy - 10} />
              <line x1={cx + 11} y1={cy + 3} x2={cx + 18} y2={cy - 3} />
            </g>
          )}
        </>
      )}
      {refDes && (
        <text x={tx} y={cy - 2} textAnchor={anchor} fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>
          {refDes}
        </text>
      )}
      {val && (
        <text className="svg-part-val" x={tx} y={cy + 10} textAnchor={anchor} fill={color} fontSize={9.5} fontFamily="var(--font-mono)">
          {val}
        </text>
      )}
    </g>
  );
};

/**
 * Standard vertical NMOS symbol centered at (cx, cy):
 * Gate pin at (cx - 26, cy + 6), Drain pin at (cx + 8, cy - 26), Source pin at (cx + 8, cy + 26)
 */
export const NmosSym: React.FC<{
  cx: number;
  cy: number;
  refDes?: string;
  part?: string;
  labelPos?: 'right' | 'top-left';
}> = ({ cx, cy, refDes = 'Q1', part = 'AO3400', labelPos = 'right' }) => (
  <g data-schematic-part={refDes || undefined}>
    <circle cx={cx} cy={cy} r={22} fill={PANEL} stroke={SIG} strokeWidth={1.4} />
    {/* Gate */}
    <line x1={cx - 26} y1={cy + 8} x2={cx - 10} y2={cy + 8} stroke={WIRE} strokeWidth={1.8} />
    <line x1={cx - 10} y1={cy - 12} x2={cx - 10} y2={cy + 12} stroke={SIG} strokeWidth={2.2} />
    {/* Broken channel segments */}
    <line x1={cx - 4} y1={cy - 13} x2={cx - 4} y2={cy - 6} stroke={SIG} strokeWidth={2.2} />
    <line x1={cx - 4} y1={cy - 3} x2={cx - 4} y2={cy + 3} stroke={SIG} strokeWidth={2.2} />
    <line x1={cx - 4} y1={cy + 6} x2={cx - 4} y2={cy + 13} stroke={SIG} strokeWidth={2.2} />
    {/* Drain & Source leads */}
    <path d={`M ${cx + 8} ${cy - 26} L ${cx + 8} ${cy - 10} L ${cx - 4} ${cy - 10}`} fill="none" stroke={WIRE} strokeWidth={1.8} />
    <path d={`M ${cx - 4} ${cy} L ${cx + 8} ${cy} L ${cx + 8} ${cy + 26}`} fill="none" stroke={WIRE} strokeWidth={1.8} />
    <line x1={cx - 4} y1={cy + 10} x2={cx + 8} y2={cy + 10} stroke={WIRE} strokeWidth={1.8} />
    {/* Arrow pointing IN toward channel (NMOS) */}
    <polygon points={`${cx - 3},${cy} ${cx + 3},${cy - 3.5} ${cx + 3},${cy + 3.5}`} fill={SIG} />
    {/* Pin tags */}
    <text x={cx - 24} y={cy + 4} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">G</text>
    <text x={cx + 12} y={cy - 18} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">D</text>
    <text x={cx + 12} y={cy + 24} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">S</text>
    {labelPos === 'top-left' ? (
      <>
        <text x={cx - 24} y={cy - 23} textAnchor="end" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>{refDes}</text>
        <text x={cx - 24} y={cy - 12} textAnchor="end" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">{part}</text>
      </>
    ) : (
      <>
        <text x={cx + 26} y={cy - 2} fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>{refDes}</text>
        <text x={cx + 26} y={cy + 10} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">{part}</text>
      </>
    )}
  </g>
);

/**
 * Standard horizontal PMOS symbol centered at (cx, cy):
 * Left pin (cx - 28, cy), Right pin (cx + 28, cy), Gate pin (cx, cy + 26).
 * When leftIsDrain=true (reverse-polarity mode), left=D, right=S, body diode points D->S (left->right).
 * When leftIsDrain=false (normal high-side switch), left=S, right=D, body diode points D->S (right->left).
 */
export const PmosH: React.FC<{
  cx: number;
  cy: number;
  leftIsDrain?: boolean;
  refDes?: string;
  part?: string;
}> = ({ cx, cy, leftIsDrain = false, refDes = 'Q1', part = 'AO3401' }) => (
  <g data-schematic-part={refDes || undefined}>
    <circle cx={cx} cy={cy + 2} r={24} fill={PANEL} stroke={SIG} strokeWidth={1.4} />
    {/* Horizontal gate bar */}
    <line x1={cx - 12} y1={cy + 14} x2={cx + 12} y2={cy + 14} stroke={SIG} strokeWidth={2.2} />
    <line x1={cx} y1={cy + 14} x2={cx} y2={cy + 28} stroke={WIRE} strokeWidth={1.8} />
    {/* Broken horizontal channel */}
    <line x1={cx - 13} y1={cy + 8} x2={cx - 6} y2={cy + 8} stroke={SIG} strokeWidth={2.2} />
    <line x1={cx - 3} y1={cy + 8} x2={cx + 3} y2={cy + 8} stroke={SIG} strokeWidth={2.2} />
    <line x1={cx + 6} y1={cy + 8} x2={cx + 13} y2={cy + 8} stroke={SIG} strokeWidth={2.2} />
    {/* Left & Right pins */}
    <path d={`M ${cx - 28} ${cy} L ${cx - 10} ${cy} L ${cx - 10} ${cy + 8}`} fill="none" stroke={WIRE} strokeWidth={1.8} />
    <path d={`M ${cx + 28} ${cy} L ${cx + 10} ${cy} L ${cx + 10} ${cy + 8}`} fill="none" stroke={WIRE} strokeWidth={1.8} />
    {/* Body arrow (PMOS points OUT from channel) */}
    <line x1={cx} y1={cy + 8} x2={cx} y2={cy} stroke={WIRE} strokeWidth={1.6} />
    <polygon points={`${cx},${cy + 1} ${cx - 3.5},${cy + 6} ${cx + 3.5},${cy + 6}`} fill={SIG} />
    {/* Body diode mini-indicator across top */}
    <line x1={cx - 10} y1={cy - 10} x2={cx + 10} y2={cy - 10} stroke={PWR} strokeWidth={1.3} strokeDasharray="2 2" />
    {leftIsDrain ? (
      <>
        <polygon points={`${cx - 3},${cy - 14} ${cx - 3},${cy - 6} ${cx + 4},${cy - 10}`} fill={PWR} />
        <line x1={cx + 4} y1={cy - 14} x2={cx + 4} y2={cy - 6} stroke={PWR} strokeWidth={1.6} />
      </>
    ) : (
      <>
        <polygon points={`${cx + 3},${cy - 14} ${cx + 3},${cy - 6} ${cx - 4},${cy - 10}`} fill={PWR} />
        <line x1={cx - 4} y1={cy - 14} x2={cx - 4} y2={cy - 6} stroke={PWR} strokeWidth={1.6} />
      </>
    )}
    <text x={cx - 26} y={cy - 6} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">
      {leftIsDrain ? 'D' : 'S'}
    </text>
    <text x={cx + 20} y={cy - 6} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">
      {leftIsDrain ? 'S' : 'D'}
    </text>
    <text x={cx + 6} y={cy + 32} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">G</text>
    <text x={cx} y={cy - 26} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>
      {refDes} ({part})
    </text>
  </g>
);

/**
 * Standard NPN BJT centered at (cx, cy):
 * Base at (cx - 24, cy), Collector at (cx + 10, cy - 24), Emitter at (cx + 10, cy + 24)
 */
export const NpnSym: React.FC<{
  cx: number;
  cy: number;
  refDes?: string;
  part?: string;
}> = ({ cx, cy, refDes = 'Q1', part = 'S8050' }) => (
  <g data-schematic-part={refDes || undefined}>
    <circle cx={cx} cy={cy} r={20} fill={PANEL} stroke={SIG} strokeWidth={1.4} />
    <line x1={cx - 24} y1={cy} x2={cx - 7} y2={cy} stroke={WIRE} strokeWidth={1.8} />
    <line x1={cx - 7} y1={cy - 11} x2={cx - 7} y2={cy + 11} stroke={SIG} strokeWidth={2.4} />
    <line x1={cx - 7} y1={cy - 5} x2={cx + 10} y2={cy - 15} stroke={WIRE} strokeWidth={1.8} />
    <line x1={cx + 10} y1={cy - 15} x2={cx + 10} y2={cy - 24} stroke={WIRE} strokeWidth={1.8} />
    <line x1={cx - 7} y1={cy + 5} x2={cx + 10} y2={cy + 15} stroke={WIRE} strokeWidth={1.8} />
    <line x1={cx + 10} y1={cy + 15} x2={cx + 10} y2={cy + 24} stroke={WIRE} strokeWidth={1.8} />
    {/* Emitter arrow pointing out */}
    <polygon points={`${cx + 9},${cy + 14} ${cx + 2},${cy + 14} ${cx + 5},${cy + 8}`} fill={SIG} />
    <text x={cx - 22} y={cy - 5} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">B</text>
    <text x={cx + 14} y={cy - 16} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">C</text>
    <text x={cx + 14} y={cy + 22} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">E</text>
    <text x={cx + 24} y={cy - 2} fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>{refDes}</text>
    <text x={cx + 24} y={cy + 10} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">{part}</text>
  </g>
);

/**
 * Standard Op-Amp / Comparator triangle centered vertically at cy, left edge x, width 62:
 * Top input at (x, cy - 16), Bottom input at (x, cy + 16), Output at (x + 62, cy)
 */
export const OpAmpSym: React.FC<{
  x: number;
  cy: number;
  plusOnTop?: boolean;
  label?: string;
}> = ({ x, cy, plusOnTop = true, label = 'U1' }) => (
  <g data-schematic-part={label || undefined}>
    <polygon
      points={`${x},${cy - 32} ${x},${cy + 32} ${x + 62},${cy}`}
      fill={PANEL}
      stroke={SIG}
      strokeWidth={1.9}
      strokeLinejoin="round"
    />
    <text x={x + 8} y={cy - 12} fill={PWR} fontSize={13} fontWeight={700} fontFamily="var(--font-mono)">
      {plusOnTop ? '+' : '−'}
    </text>
    <text x={x + 8} y={cy + 20} fill={SIG} fontSize={13} fontWeight={700} fontFamily="var(--font-mono)">
      {plusOnTop ? '−' : '+'}
    </text>
    <text x={x + 25} y={cy + 4} fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>
      {label}
    </text>
  </g>
);
