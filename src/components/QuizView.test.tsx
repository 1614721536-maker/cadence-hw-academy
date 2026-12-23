// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { QuizView } from './QuizView';
import { QUIZ_QUESTIONS } from '../data/quiz';
import { createDefaultProgress } from '../utils/storage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
});

function QuizHarness() {
  const [progress, setProgress] = useState(() => createDefaultProgress());
  return (
    <QuizView
      progress={progress}
      focusQuestionId={null}
      onClearFocusQuestion={() => {}}
      onRecordAnswer={(qid, isCorrect) => {
        setProgress((prev) => {
          const wrongs = new Set(prev.quizHistory.wrongQuestionIds);
          if (!isCorrect) wrongs.add(qid);
          return {
            ...prev,
            quizHistory: {
              totalAnswered: prev.quizHistory.totalAnswered + 1,
              totalCorrect: prev.quizHistory.totalCorrect + (isCorrect ? 1 : 0),
              wrongQuestionIds: Array.from(wrongs),
            },
          };
        });
      }}
      onRemoveWrong={() => {}}
      onOpenLesson={() => {}}
    />
  );
}

describe('QuizView round isolation', () => {
  it('unlocks options and hides explanation when switching to mistake retry after a wrong stage answer', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(<QuizHarness />);
    });

    // Click a guaranteed wrong option for the first displayed question in stage mode
    const wrongIdx = (QUIZ_QUESTIONS[0].answerIndex + 1) % QUIZ_QUESTIONS[0].options.length;
    const stageOptions = Array.from(host.querySelectorAll<HTMLButtonElement>('button.quiz-option'));
    expect(stageOptions).toHaveLength(4);
    await act(async () => {
      stageOptions[wrongIdx].click();
    });
    expect(host.querySelectorAll<HTMLButtonElement>('button.quiz-option:disabled')).toHaveLength(4);
    expect(host.textContent).toContain('回答有误');

    // Switch to mistake-book retry tab -> options unlocked, explanation hidden, cumulative history kept
    const tabs = Array.from(host.querySelectorAll<HTMLButtonElement>('button[role="tab"]'));
    const mistakeTab = tabs.find((b) => b.textContent?.includes('错题本重练'));
    expect(mistakeTab).toBeTruthy();
    await act(async () => {
      mistakeTab!.click();
    });

    expect(host.textContent).toContain('错题本：1 题');
    expect(host.textContent).toContain('历史累计：0 / 1 正确');
    expect(host.querySelectorAll<HTMLButtonElement>('button.quiz-option:disabled')).toHaveLength(0);
    expect(host.textContent).not.toContain('回答有误');

    await act(async () => {
      root.unmount();
    });
  });
});
