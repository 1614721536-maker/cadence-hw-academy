import { it, expect, vi, afterEach } from 'vitest';
import { runQuality, evidence } from './benchTutor';
import type { TutorConfig } from './tutor';

const config:TutorConfig={provider:'openai-compat',baseUrl:'https://example.invalid/v1',model:'test',apiKey:'dummy'};
afterEach(()=>vi.unstubAllGlobals());
it('uses two linked oral turns and two isolated reviews, without leaking configuration into prompts',async()=>{
  const samples=[
    '说反了，纹波与电感成反比，电感电流的斜率会怎么变？',
    '正确，减半后是 0.239 A，满载峰值怎么计算？',
    '冲突，12V × 0.275 = 3.3 V，在 COUT 对 PGND 测量。',
    '条件不足，需要上下臂阻值才能计算。'
  ];
  const prompts:{role:string;content:string}[][]=[];
  vi.stubGlobal('fetch',vi.fn(async(_url:string,opts:RequestInit)=>{
    prompts.push(JSON.parse(String(opts.body)).messages);
    return new Response(JSON.stringify({choices:[{message:{content:samples[prompts.length-1]}}]}));
  }));
  const replies:string[]=[];
  await runQuality(config,r=>replies.push(r),()=>false);
  expect(replies).toHaveLength(4);
  expect(prompts.map(m=>m.length)).toEqual([2,4,2,2]);
  expect(prompts[1][2].content).toContain('反比');
  expect(prompts[2][0].content).toContain('独立计算');
  expect(JSON.stringify(prompts)).not.toContain('dummy');
  replies.forEach((r,i)=>{
    expect(evidence(i,r)).toBe(true);
    expect(evidence(i,'没问题，照做即可。')).toBe(false);
  });
  expect(evidence(0,'减半吗？为什么？')).toBe(false);
});
it('stops on authorization errors and never echoes the server body',async()=>{
  const fetcher=vi.fn(async()=>new Response('dummy',{status:401}));
  vi.stubGlobal('fetch',fetcher);
  const record=vi.fn();
  await expect(runQuality({...config,provider:'offline'},record,()=>false)).rejects.toThrow('未发起');
  expect(fetcher).not.toHaveBeenCalled();
  await expect(runQuality(config,record,()=>false)).rejects.toThrow(/^API 接口返回 401，请核对服务配置与额度。$/);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(record).not.toHaveBeenCalled();
});
