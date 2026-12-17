import type { CompositeCircuitId, CompositeDesignGuide } from '../types';
import { COMPOSITE_DESIGN_GUIDES_1 } from './compositeDesignGuides1';
import { COMPOSITE_DESIGN_GUIDES_2 } from './compositeDesignGuides2';
import { COMPOSITE_DESIGN_GUIDES_3 } from './compositeDesignGuides3';
import { COMPOSITE_DESIGN_GUIDES_4 } from './compositeDesignGuides4';

export const COMPOSITE_DESIGN_GUIDES: Record<CompositeCircuitId, CompositeDesignGuide> = {
  ...COMPOSITE_DESIGN_GUIDES_1,
  ...COMPOSITE_DESIGN_GUIDES_2,
  ...COMPOSITE_DESIGN_GUIDES_3,
  ...COMPOSITE_DESIGN_GUIDES_4,
};
