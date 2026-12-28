import { useEffect, useRef } from 'react';

const positions: Record<string, [number, number]> = {
  D_AIN: [44, 154], R1: [106, 98], R2: [164, 154], C1: [218, 154],
  U_BUF: [313, 118], C_BUF: [396, 55], R_ISO: [459, 118], C_ADC: [543, 171],
};

// Keep the active branch in view on mobile. The nodes use the same designators
// as the fault bench and the Level 2 course.
export function AfeCircuit({ active }: { active: string }) {
  const viewport = useRef<HTMLDivElement>(null);
  const [x, y] = positions[active];
  useEffect(() => {
    const wrap = viewport.current;
    if (wrap) wrap.scrollLeft = x * wrap.scrollWidth / 642 - wrap.clientWidth / 2;
  }, [x]);
  const color = (ref: string) => ref === active ? '#ffcf75' : '#d0e0f0';
  const ground = (cx: number, cy: number) => (
    <path d={`M${cx - 10} ${cy}h20m-17 4h14m-11 4h8`} stroke="#7ccdbc" fill="none" />
  );
  return (
    <div ref={viewport} className="afe-circuit" tabIndex={0}>
      <svg viewBox="0 0 642 239" role="img" aria-label={`0 至 15 V 采集通道原理图，当前高亮 ${active}`}>
        <g fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx={x} cy={y} r={active === 'U_BUF' ? 46 : 32} fill="#fbbf241a" stroke="#f7bd56" strokeDasharray="3 4"/>
          <path stroke="#76cfc1" d="M15 98H82M130 98H282M44 98V134M44 174V210M164 98V130M164 178V210M218 98V149M218 159V210M360 118H435M483 118H618M543 118V166M543 176V210M282 138H261V188H390V118M313 142V164M313 94V35H396V50M396 60V77"/>
          {ground(44,210)}{ground(164,210)}{ground(218,210)}{ground(313,164)}{ground(396,77)}{ground(543,210)}
          <rect x="82" y="90" width="48" height="16" stroke={color('R1')}/>
          <rect x="156" y="130" width="16" height="48" stroke={color('R2')}/>
          <rect x="435" y="110" width="48" height="16" stroke={color('R_ISO')}/>
          <path d="M44 134V138M33 138H55L44 154ZM33 170H55L44 154ZM44 170V174M29 158L33 154H55L59 150" stroke={color('D_AIN')}/>
          <path d="M202 149H234M202 159H234" stroke={color('C1')}/>
          <path d="M383 50H409M383 60H409" stroke={color('C_BUF')}/>
          <path d="M527 166H559M527 176H559" stroke={color('C_ADC')}/>
          <path d="M282 78V158L360 118ZM290 98H302M296 92V104M290 138H302" stroke={color('U_BUF')}/>
          <g fill="#78e9d3">{[[44,98],[164,98],[218,98],[390,118],[543,118],[313,35]].map(([cx,cy]) =>
            <circle key={cx} cx={cx} cy={cy} r="4"/>)}</g>
        </g>
        <g fontFamily="ui-monospace,Consolas,monospace" textAnchor="middle" fontSize="13" fontWeight="600">
          <g fill="#80e8d7">
            <text x="44" y="70">TP_VIN</text><text x="193" y="70">TP_SENSE</text>
            <text x="313" y="21">TP_3V3A</text><text x="389" y="106">TP_AMP</text>
            <text x="543" y="100">TP_ADC</text><text x="609" y="103">PA0</text>
          </g>
          <text x="85" y="159" fill={color('D_AIN')}>D_AIN</text>
          <text x="106" y="78" fill={color('R1')}>R1</text><text x="134" y="159" fill={color('R2')}>R2</text>
          <text x="244" y="159" fill={color('C1')}>C1</text><text x="320" y="122" fill={color('U_BUF')}>U_BUF</text>
          <text x="445" y="60" fill={color('C_BUF')}>C_BUF</text><text x="459" y="99" fill={color('R_ISO')}>R_ISO</text>
          <text x="593" y="176" fill={color('C_ADC')}>C_ADC</text>
        </g>
        <text x="263" y="218" fontSize="12.5" fill="#b6c9dc">地符号均为本通道参考地 · 反馈取自 R_ISO 前</text>
      </svg>
    </div>
  );
}
