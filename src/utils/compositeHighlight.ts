import {
  expandCompositeAliases,
  normalizeCompositeRefDes,
  splitCompositeRefDes,
} from '../data/compositePartValues';

export interface SvgPartBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  vbW: number;
  vbH: number;
  matchCount: number;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Expand shorthand like "U4A/B" -> ["U4A", "U4B"], "R_FB1/2" -> ["R_FB1", "R_FB2"]. */
function expandShorthand(raw: string): string {
  return raw
    .replace(/\b([A-Za-z_]+\d+)([A-Z])\/([A-Z])\b/g, '$1$2 / $1$3')
    .replace(/\b([A-Za-z_]+)(\d+)\/(\d+)\b/g, '$1$2 / $1$3');
}

/** Build strict uppercase token set for a composite refDes query (e.g. "R6 / R7 / C6"). */
export function buildCompositeQueryTokens(refDes: string): string[] {
  const expanded = expandShorthand(normalizeCompositeRefDes(refDes));
  const tokens = new Set<string>();
  for (const seg of splitCompositeRefDes(expanded)) {
    const upper = seg.toUpperCase();
    if (!upper) continue;
    for (const alias of expandCompositeAliases(upper)) {
      tokens.add(alias);
    }
    if (upper.includes('_')) {
      const compact = upper.replace(/_/g, '');
      if (compact.length >= 2) tokens.add(compact);
    }
  }
  return Array.from(tokens);
}

/** Check whether a `data-schematic-part` attribute strictly matches any query token. */
export function matchCompositePartAttr(attrValue: string, queryTokens: string[]): boolean {
  if (!attrValue || queryTokens.length === 0) return false;
  const querySet = new Set(queryTokens.map((t) => t.toUpperCase()));
  const expanded = expandShorthand(normalizeCompositeRefDes(attrValue));
  for (const seg of splitCompositeRefDes(expanded)) {
    const upper = seg.toUpperCase();
    for (const alias of expandCompositeAliases(upper)) {
      if (querySet.has(alias)) return true;
    }
    if (upper.includes('_')) {
      const compact = upper.replace(/_/g, '');
      if (compact.length >= 2 && querySet.has(compact)) return true;
    }
  }
  return false;
}

/** Pick a crisp short label to show inside the tiny SVG highlight callout pill. */
export function formatPartTagLabel(attrValue: string, requestedRef: string): string {
  const reqSegs = splitCompositeRefDes(requestedRef);
  if (reqSegs.length === 1) {
    return reqSegs[0];
  }
  const attrSegs = splitCompositeRefDes(attrValue);
  if (attrSegs.length === 1) return attrSegs[0];
  const norm = normalizeCompositeRefDes(attrValue);
  return norm.length <= 12 ? norm : attrSegs[0] ?? norm;
}

/**
 * Resolve all tightest matching SVG elements for `highlightedRefDes` inside a composite SVG.
 * Uses explicit `data-schematic-part` tags first (100% deterministic, zero false hits).
 */
export function resolveCompositePartElements(
  svgEl: SVGSVGElement,
  highlightedRefDes: string
): SVGGraphicsElement[] {
  const queryTokens = buildCompositeQueryTokens(highlightedRefDes);
  if (queryTokens.length === 0) return [];

  const tagged = Array.from(svgEl.querySelectorAll('[data-schematic-part]')).filter(
    (el) => !el.closest('[data-zone-box="true"]')
  );

  const matched = tagged.filter((el) =>
    matchCompositePartAttr(el.getAttribute('data-schematic-part') ?? '', queryTokens)
  );

  if (matched.length <= 1) {
    return matched as SVGGraphicsElement[];
  }

  // If both a parent <g> and a nested child carry the exact same match, keep the tighter child
  // (e.g. clicking R_ILIM nested inside U3 when both were matched, keep the child).
  const matchedSet = new Set<Element>(matched);
  const pruned = matched.filter((el) => {
    for (const other of matchedSet) {
      if (other !== el && el.contains(other)) {
        return false;
      }
    }
    return true;
  });

  return pruned as SVGGraphicsElement[];
}

/** Clear all composite single-part highlight classes and overlay rings/tags from an SVG. */
export function clearCompositePartHighlight(svgEl: SVGSVGElement): void {
  svgEl.classList.remove('svg-composite-part-focus');
  svgEl
    .querySelectorAll('.svg-part-active, .svg-block-has-active')
    .forEach((el) => el.classList.remove('svg-part-active', 'svg-block-has-active'));
  svgEl
    .querySelectorAll('.svg-part-highlight-ring, .svg-part-highlight-tag')
    .forEach((el) => el.remove());
}

/**
 * Apply exact single-component (or card-group) highlight overlays on a composite SVG,
 * isolating nested children so parent `g[data-subblock]` opacity never dims the active part.
 */
export function applyCompositePartHighlight(
  svgEl: SVGSVGElement,
  highlightedRefDes: string | null | undefined
): SvgPartBounds | null {
  clearCompositePartHighlight(svgEl);
  if (!highlightedRefDes || !highlightedRefDes.trim()) return null;

  const targets = resolveCompositePartElements(svgEl, highlightedRefDes);
  const vb = svgEl.viewBox?.baseVal;
  const vbW = vb && vb.width > 0 ? vb.width : 980;
  const vbH = vb && vb.height > 0 ? vb.height : 390;

  if (targets.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0, vbW, vbH, matchCount: 0 };
  }

  svgEl.classList.add('svg-composite-part-focus');

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const target of targets) {
    target.classList.add('svg-part-active');
    // Walk ancestors up to <svg> so containing <g data-subblock> or IC <g> keeps opacity: 1
    let anc: Element | null = target.parentElement;
    while (anc && anc !== svgEl) {
      if (anc.tagName.toLowerCase() === 'g') {
        anc.classList.add('svg-block-has-active');
      }
      anc = anc.parentElement;
    }

    if (typeof target.getBBox === 'function') {
      try {
        const b = target.getBBox();
        if (b.width > 0 && b.height > 0 && b.width < 520 && b.height < 320) {
          const pad = 6;
          const rx = Math.max(2, b.x - pad);
          const ry = Math.max(2, b.y - pad);
          const rw = Math.min(vbW - rx - 2, b.width + pad * 2);
          const rh = Math.min(vbH - ry - 2, b.height + pad * 2);

          minX = Math.min(minX, rx);
          minY = Math.min(minY, ry);
          maxX = Math.max(maxX, rx + rw);
          maxY = Math.max(maxY, ry + rh);

          const ring = document.createElementNS(SVG_NS, 'rect');
          ring.setAttribute('class', 'svg-part-highlight-ring');
          ring.setAttribute('x', String(rx));
          ring.setAttribute('y', String(ry));
          ring.setAttribute('width', String(rw));
          ring.setAttribute('height', String(rh));
          ring.setAttribute('rx', '6');
          svgEl.appendChild(ring);

          // Tiny crisp refDes micro-badge anchored above (or below if near top edge)
          const label = formatPartTagLabel(
            target.getAttribute('data-schematic-part') ?? '',
            highlightedRefDes
          );
          const tagH = 14;
          const tagW = Math.max(24, label.length * 6.2 + 10);
          const tagX = Math.max(3, Math.min(vbW - tagW - 3, rx + rw / 2 - tagW / 2));
          const placeBelow = ry < tagH + 6;
          const tagY = placeBelow ? Math.min(vbH - tagH - 3, ry + rh + 3) : ry - tagH - 3;

          const tagG = document.createElementNS(SVG_NS, 'g');
          tagG.setAttribute('class', 'svg-part-highlight-tag');

          const tagBg = document.createElementNS(SVG_NS, 'rect');
          tagBg.setAttribute('x', String(tagX));
          tagBg.setAttribute('y', String(tagY));
          tagBg.setAttribute('width', String(tagW));
          tagBg.setAttribute('height', String(tagH));
          tagBg.setAttribute('rx', '4');
          tagG.appendChild(tagBg);

          const tagTxt = document.createElementNS(SVG_NS, 'text');
          tagTxt.setAttribute('x', String(tagX + tagW / 2));
          tagTxt.setAttribute('y', String(tagY + 10.2));
          tagTxt.setAttribute('text-anchor', 'middle');
          tagTxt.textContent = label;
          tagG.appendChild(tagTxt);

          svgEl.appendChild(tagG);
        }
      } catch {
        // Ignore getBBox failures in non-layout environments (e.g. jsdom)
      }
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return { x: 0, y: 0, width: 0, height: 0, vbW, vbH, matchCount: targets.length };
  }

  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    vbW,
    vbH,
    matchCount: targets.length,
  };
}

/**
 * Given a clicked DOM element inside a composite SVG, resolve either the exact
 * clicked `data-schematic-part` refDes or the containing `data-subblock` id.
 */
export function resolveCompositeClick(
  target: EventTarget | null,
  svgEl: SVGSVGElement
): { kind: 'part'; refDes: string } | { kind: 'block'; blockId: string } | null {
  if (!(target instanceof Element) || target === svgEl) return null;
  let cur: Element | null = target;
  while (cur && cur !== svgEl) {
    if (cur.getAttribute('data-zone-box') === 'true') {
      // Clicked on dashed zone background -> fall through to subblock lookup
      const blk = cur.closest('[data-subblock]');
      const bid = blk?.getAttribute('data-subblock');
      return bid ? { kind: 'block', blockId: bid } : null;
    }
    const partAttr = cur.getAttribute('data-schematic-part');
    if (partAttr && partAttr.trim()) {
      return { kind: 'part', refDes: normalizeCompositeRefDes(partAttr) };
    }
    const blockAttr = cur.getAttribute('data-subblock');
    if (blockAttr && blockAttr.trim()) {
      return { kind: 'block', blockId: blockAttr };
    }
    cur = cur.parentElement;
  }
  return null;
}
