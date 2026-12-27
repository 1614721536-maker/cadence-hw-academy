import { useRef, useState } from 'react';
import { brief, type Rev } from '../data/studio';

export function DesignDrawing({a,rev}:{a:string[];rev:Rev}) {
  const svg = useRef<SVGSVGElement>(null);
  const [error, setError] = useState(false);
  const buffer=a[0]==='buffer';
  const pin=(i:number,net:string)=>a[i]===net?'1':'2';
  const save=async()=>{
    if (!svg.current) return;
    const src=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg.current)],{type:'image/svg+xml;charset=utf-8'}));
    try {
      const img=new Image();
      img.src=src;
      await img.decode();
      const canvas=document.createElement('canvas');
      canvas.width=1680;canvas.height=716;
      const ctx=canvas.getContext('2d');
      if(!ctx)throw Error();
      ctx.drawImage(img,0,0,1680,716);
      const link=document.createElement('a');
      link.download='HW-AFE-Rev-'+rev+'-teaching.png';
      link.href=canvas.toDataURL('image/png');
      document.body.append(link);link.click();link.remove();
      setError(false);
    } catch { setError(true); }
    finally { URL.revokeObjectURL(src); }
  };
  return <div className="stack-sm">
    <div className="st-bar"><h3>你的接线 · Rev {rev}</h3><button className="btn btn-sm" onClick={save}>导出原理图 PNG</button></div>
    <div style={{overflowX:'auto',borderRadius:10}}>
      <svg ref={svg} xmlns="http://www.w3.org/2000/svg" width="840" height="358" viewBox="0 0 840 358"
        style={{display:'block',width:'100%',minWidth:610,height:'auto'}} role="img" aria-label={'R1 串联，R2 与 C1 并联到地，SENSE 经'+(buffer?'缓冲器':'直连')+'送入 ADC'}>
        <rect width="840" height="358" fill="#101d2c"/>
        <g fontFamily="Arial, sans-serif" fill="#e1edf9" fontSize="17">
          <text x="30" y="36" fontWeight="bold">HW-AFE　/　Rev {rev}　·　0–{brief(rev).vin} V</text>
          <text x="810" y="36" textAnchor="end" fill="#93aac3">教学等效图　·　仅表示所填网络</text>
          <g stroke="#54d7eb" strokeWidth="3" fill="none" strokeLinejoin="round">
            <path d="M44 122 H130 M218 122 H530 M270 122 V182 M270 252 V289 H425 V225 M425 122 V208 M396 208 H454 M396 225 H454 M345 289 V306 M327 306 H363 M333 314 H357 M340 322 H350"/>
            <circle cx="44" cy="122" r="5"/>
            <g stroke="#f9c579">
              <rect x="130" y="111" width="88" height="22"/><rect x="259" y="182" width="22" height="70"/>
            </g>
            {buffer?<path d="M530 122 H552 M552 78 V201 L644 141 Z M644 141 H702 M665 141 V227 H520 V163 H552"/>:
              <path d="M530 122 H702"/>}
            <rect x="702" y="90" rx="7" width="106" height="88"/>
          </g>
          <g fill="#54d7eb"><circle cx="270" cy="122" r="5"/><circle cx="425" cy="122" r="5"/><circle cx="345" cy="289" r="5"/>
            {buffer&&<circle cx="665" cy="141" r="5"/>}</g>
          {buffer&&<><text x="562" y="128">+</text><text x="562" y="169">−</text><text x="558" y="257">1× 缓冲</text></>}
          <text x="39" y="101">VIN</text><text x="175" y="83" textAnchor="middle">R1　{a[1]} kΩ</text>
          <text x="345" y="102" textAnchor="middle" fill="#54d7eb">SENSE</text>
          <text x="230" y="210" textAnchor="end">R2</text><text x="230" y="234" textAnchor="end">{a[2]} kΩ</text>
          <text x="383" y="210" textAnchor="end">C1</text><text x="383" y="234" textAnchor="end">{a[3]} nF</text>
          <text x="345" y="346" textAnchor="middle">GND</text>
          <text x="755" y="129" textAnchor="middle">ADC</text><text x="755" y="153" textAnchor="middle">3.3 V</text>
          <g fontSize="14" fill="#f9c579">
            <text x="115" y="110">{pin(4,'VIN')}</text><text x="225" y="110">{pin(4,'SENSE')}</text>
            <text x="284" y="176">{pin(6,'SENSE')}</text><text x="284" y="268">{pin(6,'GND')}</text>
            <text x="436" y="202">{pin(8,'SENSE')}</text><text x="436" y="244">{pin(8,'GND')}</text>
          </g>
        </g>
      </svg>
    </div>
    <small>金色小字为端子号。仅还原所填拓扑，电源、保护、去耦及器件真实引脚需在 Capture 中补齐。小屏可左右滑动查看。</small>
    {error && <p role="alert">当前浏览器无法保存 PNG，请用浏览器截取图纸。</p>}
  </div>;
}
