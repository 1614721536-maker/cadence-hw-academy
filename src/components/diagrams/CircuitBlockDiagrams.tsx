import React, { useEffect, useRef } from 'react';
import type { CircuitBlockId } from '../../types';
import {
  extractPartMatchTokens,
  findMatchingKeyPart,
  matchSchematicPartAttr,
  matchSvgLabelTokens,
} from '../../utils/schematicHighlight';
import { renderCircuitSchematicPart1 } from './CircuitSchematicsPart1';
import { renderCircuitSchematicPart2 } from './CircuitSchematicsPart2';
import { renderCircuitSchematicPart3 } from './CircuitSchematicsPart3';
import { renderCircuitSchematicPart4 } from './CircuitSchematicsPart4';

export interface HighlightedPartRef {
  part: string;
  value?: string;
  exactRef?: string;
}

export interface DiagramPartSelection {
  part: string;
  value: string;
  rawRef?: string;
  labels?: string[];
  keyPart?: { part: string; value: string } | null;
}

interface CircuitBlockDiagramProps {
  blockId: CircuitBlockId;
  layerState?: (ref: string) => 'current' | 'past' | 'future' | undefined;
  onDetectedRefs?: (refs: string[]) => void;
  highlightedPart?: HighlightedPartRef | null;
  keyParts?: { part: string; value: string }[];
  onSelectPart?: (part: DiagramPartSelection) => void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export const CircuitBlockDiagram: React.FC<CircuitBlockDiagramProps> = ({
  blockId,
  layerState,
  onDetectedRefs,
  highlightedPart,
  keyParts,
  onSelectPart,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const onDetectedRefsRef = useRef(onDetectedRefs);
  onDetectedRefsRef.current = onDetectedRefs;

  useEffect(() => {
    const groups = containerRef.current?.querySelectorAll('g[data-schematic-part]');
    const found: string[] = [];
    groups?.forEach(group => {
      const ref = group.getAttribute('data-schematic-part') ?? '';
      if (ref) found.push(ref);
    });
    onDetectedRefsRef.current?.(found);
  }, [blockId]);

  useEffect(() => {
    const groups = containerRef.current?.querySelectorAll('g[data-schematic-part]');
    groups?.forEach(group => {
      const ref = group.getAttribute('data-schematic-part') ?? '';
      const state = layerState?.(ref);
      if (state) group.setAttribute('data-study-layer', state);
      else group.removeAttribute('data-study-layer');
    });
  }, [blockId, layerState]);

  const svg =
    renderCircuitSchematicPart1(blockId) ??
    renderCircuitSchematicPart2(blockId) ??
    renderCircuitSchematicPart3(blockId) ??
    renderCircuitSchematicPart4(blockId);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const svgEl = container.querySelector('svg');
    if (!svgEl) return;

    // 1. Reset any prior highlight classes & overlay rings
    svgEl.classList.remove('svg-schematic-focus');
    svgEl.querySelectorAll('.svg-part-active').forEach((el) => el.classList.remove('svg-part-active'));
    svgEl.querySelectorAll('.svg-part-highlight-ring').forEach((el) => el.remove());

    if (!highlightedPart) return;

    const allTexts = Array.from(svgEl.querySelectorAll('text'));
    const targets = new Set<SVGGraphicsElement>();

    // Prefer exact `<g data-schematic-part="...">` match when targeting a specific refdes
    const exactRef = highlightedPart.exactRef?.trim();
    if (exactRef) {
      const partGroups = Array.from(svgEl.querySelectorAll('g[data-schematic-part]'));
      for (const g of partGroups) {
        const attr = g.getAttribute('data-schematic-part') ?? '';
        if (matchSchematicPartAttr(attr, exactRef)) {
          targets.add(g as unknown as SVGGraphicsElement);
        }
      }
    }

    // Fallback to token-based text & IC-box matching (covers combined keyPart cards, steps, and unlabeled IC rects)
    if (targets.size === 0) {
      const { primary, secondary } = extractPartMatchTokens(
        highlightedPart.part,
        highlightedPart.value ?? ''
      );
      if (primary.length === 0 && secondary.length === 0) return;

      let matchedTexts = allTexts.filter((t) => matchSvgLabelTokens(t.textContent ?? '', primary));
      if (matchedTexts.length === 0 && secondary.length > 0) {
        matchedTexts = allTexts.filter((t) => matchSvgLabelTokens(t.textContent ?? '', secondary));
      }
      if (matchedTexts.length === 0) return;

      const allRects = Array.from(svgEl.querySelectorAll('rect')).filter(
        (r) => !r.classList.contains('svg-part-highlight-ring')
      );

      for (const textEl of matchedTexts) {
        const parent = textEl.parentElement;
        if (parent && parent.tagName.toLowerCase() === 'g' && (parent as Element) !== svgEl) {
          targets.add(parent as unknown as SVGGraphicsElement);
        } else {
          targets.add(textEl as unknown as SVGGraphicsElement);
          // Also highlight compact IC/component box enclosing this direct text label
          if (typeof textEl.getBBox === 'function') {
            try {
              const tb = textEl.getBBox();
              const cx = tb.x + tb.width / 2;
              const cy = tb.y + tb.height / 2;
              for (const rectEl of allRects) {
                const rx = parseFloat(rectEl.getAttribute('x') ?? 'NaN');
                const ry = parseFloat(rectEl.getAttribute('y') ?? 'NaN');
                const rw = parseFloat(rectEl.getAttribute('width') ?? 'NaN');
                const rh = parseFloat(rectEl.getAttribute('height') ?? 'NaN');
                if (
                  Number.isFinite(rx) &&
                  Number.isFinite(ry) &&
                  Number.isFinite(rw) &&
                  Number.isFinite(rh) &&
                  rw > 0 &&
                  rh > 0 &&
                  rw <= 230 &&
                  rh <= 160 &&
                  cx >= rx - 4 &&
                  cx <= rx + rw + 4 &&
                  cy >= ry - 4 &&
                  cy <= ry + rh + 4
                ) {
                  targets.add(rectEl as unknown as SVGGraphicsElement);
                }
              }
            } catch {
              // Ignore getBBox errors on hidden SVG elements
            }
          }
        }
      }
    }

    if (targets.size === 0) return;
    svgEl.classList.add('svg-schematic-focus');

    for (const target of targets) {
      target.classList.add('svg-part-active');
      // Ensure child texts inside highlighted IC rect also remain crisp
      if (target.tagName.toLowerCase() === 'rect') {
        const rx = parseFloat(target.getAttribute('x') ?? '0');
        const ry = parseFloat(target.getAttribute('y') ?? '0');
        const rw = parseFloat(target.getAttribute('width') ?? '0');
        const rh = parseFloat(target.getAttribute('height') ?? '0');
        for (const t of allTexts) {
          if (typeof t.getBBox !== 'function') continue;
          try {
            const tb = t.getBBox();
            const cx = tb.x + tb.width / 2;
            const cy = tb.y + tb.height / 2;
            if (cx >= rx && cx <= rx + rw && cy >= ry && cy <= ry + rh) {
              t.classList.add('svg-part-active');
            }
          } catch {
            // Ignore
          }
        }
      }

      if (typeof target.getBBox === 'function') {
        try {
          const b = target.getBBox();
          if (b.width > 0 && b.height > 0 && b.width < 460 && b.height < 260) {
            const pad = 6;
            const ring = document.createElementNS(SVG_NS, 'rect');
            ring.setAttribute('class', 'svg-part-highlight-ring');
            ring.setAttribute('x', String(Math.max(2, b.x - pad)));
            ring.setAttribute('y', String(Math.max(2, b.y - pad)));
            ring.setAttribute('width', String(b.width + pad * 2));
            ring.setAttribute('height', String(b.height + pad * 2));
            ring.setAttribute('rx', '6');
            svgEl.appendChild(ring);
          }
        } catch {
          // Ignore getBBox failure in non-layout environments (e.g. jsdom)
        }
      }
    }
  }, [blockId, highlightedPart?.part, highlightedPart?.value, highlightedPart?.exactRef]);

  const handleDiagramClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onSelectPart) return;
    const svgEl = containerRef.current?.querySelector('svg');
    if (!svgEl) return;

    const clickedEl = e.target as Element | null;
    if (!clickedEl || clickedEl === svgEl) return;

    let rawRef = '';
    const labels: string[] = [];

    // 1. Walk up to the nearest component `<g>` and preserve exact `data-schematic-part`
    let cur: Element | null = clickedEl;
    let partGroup: Element | null = null;
    while (cur && cur !== svgEl) {
      if (cur.tagName.toLowerCase() === 'g') {
        const attr = cur.getAttribute('data-schematic-part')?.trim() ?? '';
        if (attr) {
          rawRef = attr;
          partGroup = cur;
          break;
        }
        if (!partGroup) {
          partGroup = cur;
        }
      }
      cur = cur.parentElement;
    }

    if (rawRef) {
      labels.push(rawRef);
    }

    // 2. Direct text click
    if (clickedEl.tagName.toLowerCase() === 'text') {
      const txt = (clickedEl.textContent ?? '').trim();
      if (txt) labels.push(txt);
    }

    // 3. Collect all text labels inside the clicked component `<g>`
    if (partGroup) {
      partGroup.querySelectorAll('text').forEach((t) => {
        const txt = (t.textContent ?? '').trim();
        if (txt) labels.push(txt);
      });
    }

    // 4. Clicked on a standalone IC `<rect>` directly under `<svg>` -> collect texts inside its bounds
    if (labels.length === 0 && clickedEl.tagName.toLowerCase() === 'rect') {
      const rx = parseFloat(clickedEl.getAttribute('x') ?? 'NaN');
      const ry = parseFloat(clickedEl.getAttribute('y') ?? 'NaN');
      const rw = parseFloat(clickedEl.getAttribute('width') ?? 'NaN');
      const rh = parseFloat(clickedEl.getAttribute('height') ?? 'NaN');
      if (Number.isFinite(rx) && Number.isFinite(ry) && rw <= 240 && rh <= 180) {
        svgEl.querySelectorAll('text').forEach((t) => {
          if (typeof t.getBBox !== 'function') return;
          try {
            const tb = t.getBBox();
            const cx = tb.x + tb.width / 2;
            const cy = tb.y + tb.height / 2;
            if (cx >= rx - 4 && cx <= rx + rw + 4 && cy >= ry - 4 && cy <= ry + rh + 4) {
              const txt = (t.textContent ?? '').trim();
              if (txt) labels.push(txt);
            }
          } catch {
            // Ignore
          }
        });
      }
    }

    const dedupLabels = Array.from(new Set(labels));
    const matchedCard =
      keyParts && keyParts.length > 0 ? findMatchingKeyPart(dedupLabels, keyParts) : null;

    if (rawRef) {
      onSelectPart({
        part: rawRef,
        value: matchedCard?.value ?? '',
        rawRef,
        labels: dedupLabels,
        keyPart: matchedCard,
      });
      return;
    }

    if (matchedCard) {
      onSelectPart({
        part: matchedCard.part,
        value: matchedCard.value,
        rawRef: dedupLabels[0],
        labels: dedupLabels,
        keyPart: matchedCard,
      });
      return;
    }

    if (dedupLabels.length > 0) {
      onSelectPart({
        part: dedupLabels[0],
        value: '',
        rawRef: dedupLabels[0],
        labels: dedupLabels,
        keyPart: null,
      });
    }
  };

  return (
    <div
      ref={containerRef}
      className={`diagram-box${onSelectPart ? ' diagram-box-clickable' : ''}`}
      onClick={handleDiagramClick}
    >
      {svg}
    </div>
  );
};
