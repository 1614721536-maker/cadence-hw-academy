import React from 'react';
import type { CircuitBlockId } from '../../types';
import { renderCircuitSchematicPart1 } from './CircuitSchematicsPart1';
import { renderCircuitSchematicPart2 } from './CircuitSchematicsPart2';

interface CircuitBlockDiagramProps {
  blockId: CircuitBlockId;
}

export const CircuitBlockDiagram: React.FC<CircuitBlockDiagramProps> = ({ blockId }) => {
  const svg = renderCircuitSchematicPart1(blockId) ?? renderCircuitSchematicPart2(blockId);
  return <div className="diagram-box">{svg}</div>;
};
