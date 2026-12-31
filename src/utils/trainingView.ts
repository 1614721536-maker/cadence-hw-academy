// Only keep validated navigation choices on this history entry. No answers or account data.
export type TrainingField = 'tab' | 'circuit' | 'case' | 'math' | 'review' | 'skill' | 'bench';

export function recallView<T extends string | number>(key: TrainingField, options: readonly T[], fallback: T): T {
  try {
    const saved = window.history.state?.hardwareTraining?.[key];
    return options.find(option => option === saved) ?? fallback;
  } catch {
    return fallback;
  }
}

export function rememberView(key: TrainingField, value: string | number) {
  try {
    const state = window.history.state;
    const hardwareTraining = {...state?.hardwareTraining, [key]: value};
    window.history.replaceState({...state, hardwareTraining}, '');
  } catch {
    // Some embedded or local-file browsers disable history writes. The current view still works.
  }
}
