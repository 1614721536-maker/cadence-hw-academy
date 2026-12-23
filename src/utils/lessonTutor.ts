import type { Lesson, LessonConcept } from '../types';
import { LESSON_DEEP_DIVES } from '../data/lessonDeepDives';

// Keep a selected concept intact, including individual steps and board checks.
function conceptText(c: LessonConcept) {
  return [
    '🧩 ' + c.title, c.body,
    ...((c.mechanism ?? []).map((s, i) => (i + 1) + '. ' + s)),
    c.whyNotSimple && '设计取舍 · ' + c.whyNotSimple,
    c.inRealSchematic && '图纸定位 · ' + c.inRealSchematic,
    c.benchCheck && '实测 · ' + c.benchCheck,
    c.code,
  ].filter(Boolean).join('\n');
}

function selectedConcept(lesson: Lesson, question: string) {
  const clicked = lesson.concepts.find(c => question.includes(c.title));
  if (clicked) return clicked;
  if (/这节|本节|整节|每个|各个|逐个|全部/.test(question)) return;
  const topics = question.match(/电阻|电容|电感|磁珠|二极管|三极管|晶振|上拉|下拉|去耦|稳压管|LDO|Buck|I2C|MOSFET|UART|复位|分压|TVS|ADC|运放/gi);
  if (!topics) return;
  const related = lesson.concepts.filter(c =>
    topics.every(t => c.title.toLowerCase().includes(t.toLowerCase()))
  );
  if (related.length === 1) return related[0];
}

export function lessonTutorContext(lesson: Lesson, question: string) {
  const d = LESSON_DEEP_DIVES[lesson.id];
  const focus = selectedConcept(lesson, question);
  return [
    '【工作原理】' + d.coreMechanism,
    ...(focus ? [conceptText(focus)] : lesson.concepts.map(conceptText)),
    '【实板应用】' + d.inRealBoard,
    '【实测核对】' + d.benchChecklist.join(' / '),
    ...d.keyQuestions.map(item => item.q + ' ' + item.a),
    ...(lesson.references?.map(ref => ref.title + ' ' + ref.url) ?? []),
  ].join('\n');
}

export function lessonTutorReply(question: string, lesson: Lesson) {
  const d = LESSON_DEEP_DIVES[lesson.id];
  const focus = selectedConcept(lesson, question);
  if (focus) return conceptText(focus);
  if (/实操|菜单|怎么操作|一步步操作/.test(question)) {
    return [lesson.title, ...lesson.cadenceSteps.map((s,i) =>
      (i + 1) + '. ' + s.menuPath + '\n' + s.detail)].join('\n\n');
  }
  if (!/这节|本节|整节|本课|核心机制|这些电路|每个器件|逐个|吃透|工作原理|讲透/.test(question) ||
      /只要步骤|看哪套|踩坑|易错|术语/.test(question) && !/原理|机制|讲透/.test(question)) return null;

  return [
    '📌 ' + lesson.code + ' ' + lesson.title + '\n' + d.coreMechanism,
    ...lesson.concepts.map(conceptText),
    '🔍 在板上怎么找\n' + d.inRealBoard,
    '🔧 怎么验证\n' + d.benchChecklist.map((s,i) => (i+1)+'. '+s).join('\n'),
    '💡 ' + d.keyQuestions[0].q + '\n' + d.keyQuestions[0].a,
  ].join('\n\n');
}
