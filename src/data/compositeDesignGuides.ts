import type { CompositeCircuitId, CompositeDesignGuide } from '../types';
import { COMPOSITE_DESIGN_GUIDES_1 } from './compositeDesignGuides1';
import { COMPOSITE_DESIGN_GUIDES_2 } from './compositeDesignGuides2';

export const COMPOSITE_DESIGN_GUIDES: Record<CompositeCircuitId, CompositeDesignGuide> = {
  ...COMPOSITE_DESIGN_GUIDES_1,
  ...COMPOSITE_DESIGN_GUIDES_2,
};
