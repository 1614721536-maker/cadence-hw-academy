/**
 * Pure component-card <-> SVG schematic label matching helpers.
 * Bridges keyParts entries (e.g. "Q1 (高边 PMOS)", "CIN / COUT", "D1 稳压管")
 * to exact refdes / IC part labels rendered inside the 50 SVG schematics.
 */

const STOP_TOKENS = new Set([
  'OR',
  'AND',
  'TO',
  'IN',
  'OUT',
  'GND',
  'VCC',
  'VDD',
  'VIN',
  'VOUT',
  'DC',
  'AC',
  'IC',
  'PCB',
  'SMD',
  'X7R',
  'X5R',
  'NP0',
  'C0G',
  'ESR',
  'LOW',
  'HIGH',
  'MAX',
  'MIN',
  'TYP',
]);

/**
 * Extract prioritized matching tokens from a component card's `part` and optional `value`.
 * Primary tokens come from `part` (e.g. Q1, R1, C_FLY, CIN, COUT, U1, D1, L1, F1, TVS).
 * Secondary tokens come from specific IC model numbers in `value` (e.g. TPS63070, INA180, TL431).
 */
export function extractPartMatchTokens(partText: string, valueText = ''): {
  primary: string[];
  secondary: string[];
} {
  const primarySet = new Set<string>();
  const secondarySet = new Set<string>();

  // Expand range notation like "Q1~Q4" or "Q1-Q4" or "R1~R3"
  const rangeRe = /\b([A-Za-z]{1,3})(\d+)\s*[~～-]\s*\1?(\d+)\b/g;
  let rm: RegExpExecArray | null;
  while ((rm = rangeRe.exec(partText)) !== null) {
    const prefix = rm[1].toUpperCase();
    const start = parseInt(rm[2], 10);
    const end = parseInt(rm[3], 10);
    if (end >= start && end - start <= 8) {
      for (let i = start; i <= end; i++) {
        primarySet.add(`${prefix}${i}`);
      }
    }
  }

  // Extract ASCII identifiers from `part` (e.g. Q1, C_ss, C_FLY, CIN, COUT, D1, R_TOP, TL431, TVS)
  const rawTokens = partText.match(/[A-Za-z][A-Za-z0-9_-]{0,14}/g) ?? [];
  for (const raw of rawTokens) {
    const tok = raw.replace(/^[-_]+|[-_]+$/g, '').toUpperCase();
    if (!tok || tok.length < 2 || STOP_TOKENS.has(tok)) continue;
    // Skip pure unit-like tokens such as 10V, 47uF (these start with digit anyway)
    primarySet.add(tok);

    // Add underscore-normalized variants: C_IN <-> CIN, C_OUT <-> COUT, C_FLY <-> CFLY, R_B <-> RB
    if (tok.includes('_')) {
      const compact = tok.replace(/_/g, '');
      if (compact.length >= 2 && !STOP_TOKENS.has(compact)) {
        primarySet.add(compact);
      }
    } else if (/^([RCLDUQ])(IN|OUT|FLY|SS|LOAD|BOOT|TOP|BOT|SENSE|SHUNT|GATE|PULL|PU|PD|G|B|E|C|F|D|S)$/.test(tok)) {
      primarySet.add(`${tok[0]}_${tok.slice(1)}`);
    }
  }

  // Extract specific IC part numbers from `value` (at least 4 chars containing letters + digits, e.g. TPS63070, TL431, PC817)
  const valTokens = valueText.match(/\b[A-Za-z]{1,5}\d[A-Za-z0-9-]{1,12}\b/g) ?? [];
  for (const raw of valTokens) {
    const tok = raw.toUpperCase();
    // Ignore pure electrical values like 10uF, 100nF, 24V, 0603, 1206
    if (/^\d/.test(tok) || /^(MH|UH|NH|PF|NF|UF|MF|MV|KV|MA|UA|HZ|KHZ|MHZ)$/.test(tok)) continue;
    if (tok.length >= 4 && !STOP_TOKENS.has(tok)) {
      secondarySet.add(tok);
    }
  }

  return {
    primary: Array.from(primarySet),
    secondary: Array.from(secondarySet),
  };
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Check whether an SVG `<text>` label cleanly matches any candidate token
 * using strict alphanumeric boundaries (so 'R1' matches 'R1' / 'R1 10k' / 'R1/R2'
 * without falsely matching 'R10' or 'R12').
 */
export function matchSvgLabelTokens(svgLabel: string, tokens: string[]): boolean {
  if (!svgLabel || tokens.length === 0) return false;
  const upper = svgLabel.trim().toUpperCase();
  if (!upper) return false;

  for (const tok of tokens) {
    // Allow boundary around start/end, whitespace, punctuation, Chinese characters, or parentheses
    const re = new RegExp(`(^|[^A-Z0-9_])${escapeRegex(tok)}($|[^A-Z0-9_])`);
    if (re.test(upper)) return true;
  }
  return false;
}

/**
 * Reverse lookup: given text labels collected from a clicked SVG component group/box,
 * return the best matching keyPart card (checking primary refdes tokens before secondary IC models).
 */
export function findMatchingKeyPart<T extends { part: string; value?: string }>(
  svgLabels: string[],
  keyParts: T[]
): T | null {
  const cleanLabels = svgLabels.map((s) => s.trim()).filter(Boolean);
  if (cleanLabels.length === 0 || keyParts.length === 0) return null;

  for (const kp of keyParts) {
    const { primary } = extractPartMatchTokens(kp.part, kp.value ?? '');
    if (cleanLabels.some((lbl) => matchSvgLabelTokens(lbl, primary))) {
      return kp;
    }
  }
  for (const kp of keyParts) {
    const { secondary } = extractPartMatchTokens(kp.part, kp.value ?? '');
    if (secondary.length > 0 && cleanLabels.some((lbl) => matchSvgLabelTokens(lbl, secondary))) {
      return kp;
    }
  }
  return null;
}

/**
 * Extract all circuit components mentioned inside a step-by-step explanation sentence,
 * returning a combined HighlightedPartRef so hovering/clicking a step highlights
 * every component involved in that phase directly on the SVG schematic.
 */
export function extractStepHighlightRef(
  stepText: string,
  keyParts: { part: string; value: string }[]
): { part: string; value: string; matchedLabels: string[] } | null {
  if (!stepText || keyParts.length === 0) return null;

  const matchedTokens: string[] = [];
  const matchedLabels: string[] = [];
  const seenTokens = new Set<string>();

  for (const kp of keyParts) {
    const { primary, secondary } = extractPartMatchTokens(kp.part, kp.value);
    const hitPrimary = primary.filter((tok) => matchSvgLabelTokens(stepText, [tok]));
    const hitSecondary =
      hitPrimary.length === 0
        ? secondary.filter((tok) => matchSvgLabelTokens(stepText, [tok]))
        : [];

    if (hitPrimary.length > 0 || hitSecondary.length > 0) {
      const shortName = kp.part.split(/[（(]/)[0].trim();
      if (shortName && !matchedLabels.includes(shortName)) {
        matchedLabels.push(shortName);
      }
      for (const tok of [...hitPrimary, ...hitSecondary]) {
        if (!seenTokens.has(tok)) {
          seenTokens.add(tok);
          matchedTokens.push(tok);
        }
      }
    }
  }

  if (matchedTokens.length === 0) return null;
  return {
    part: matchedTokens.join(' / '),
    value: '',
    matchedLabels,
  };
}

export interface CoreDeepPartResolution {
  key: string | null;
  matchType: 'exact' | 'group' | 'alias' | 'ambiguous' | 'none';
  matchedKeys: string[];
  displayRef: string;
}

export function normalizePartRef(s: string): string {
  return s.replace(/_/g, '').toUpperCase().trim();
}

export function stripRefNotes(s: string): string {
  return s.replace(/[（(][^）)]*[）)]/g, '').trim();
}

/**
 * Match a clicked or selected exact refdes (e.g. "COUT", "D2", "R_SDA", "R1 / R2")
 * against an SVG `<g data-schematic-part="...">` attribute without leaking into
 * sibling parts sharing a combined keyPart card.
 */
export function matchSchematicPartAttr(attr: string, targetRef: string): boolean {
  const cleanAttr = attr.trim();
  const cleanTarget = targetRef.trim();
  if (!cleanAttr || !cleanTarget) return false;

  const targetSegments = cleanTarget
    .split(/\s*\/\s*/)
    .map((seg) => stripRefNotes(seg))
    .filter(Boolean);
  const targetNorms = new Set<string>([
    normalizePartRef(cleanTarget),
    normalizePartRef(stripRefNotes(cleanTarget)),
    ...targetSegments.map(normalizePartRef),
  ]);

  const attrStripped = stripRefNotes(cleanAttr);
  if (targetNorms.has(normalizePartRef(cleanAttr)) || targetNorms.has(normalizePartRef(attrStripped))) {
    return true;
  }

  // Handle descriptive SVG attrs such as "U1 TL431", "D1 · PESD1CAN", "PTC1 / 10Ω", "RL / 继电器", "K1 线圈"
  const headToken = attrStripped.split(/[\s/·]+/)[0] ?? '';
  if (headToken && /^[A-Za-z][A-Za-z0-9_]*$/.test(headToken) && targetNorms.has(normalizePartRef(headToken))) {
    return true;
  }

  return false;
}

/**
 * Resolve a clicked SVG schematic refdes to its owning key in CORE_PART_DEEP_DIVES[blockId].parts.
 * Prioritizes exact refdes matches before parenthetical stripping, head-token extraction,
 * sub-unit fallback, and keyPart card alias lookup.
 */
export function resolveCoreDeepPartKey(
  rawRef: string,
  deepKeys: string[],
  fallbackLabels: string[] = [],
  keyParts: { part: string; value?: string }[] = []
): CoreDeepPartResolution {
  const displayRef = rawRef.trim();
  if (!displayRef || deepKeys.length === 0) {
    return { key: null, matchType: 'none', matchedKeys: [], displayRef };
  }

  const findByNorm = (candidate: string): string[] => {
    const targetNorm = normalizePartRef(candidate);
    if (!targetNorm) return [];
    return deepKeys.filter((k) => {
      if (normalizePartRef(k) === targetNorm) return true;
      return k.split(' / ').some((seg) => normalizePartRef(seg) === targetNorm);
    });
  };

  // 1. Exact refdes match (handles all standard refdeses and exact group titles like "FB1 / L1")
  const exactHits = findByNorm(displayRef);
  if (exactHits.length === 1) {
    const key = exactHits[0];
    const isExactWhole = normalizePartRef(key) === normalizePartRef(displayRef);
    return {
      key,
      matchType: !isExactWhole && key.includes(' / ') ? 'group' : 'exact',
      matchedKeys: exactHits,
      displayRef,
    };
  }
  if (exactHits.length > 1) {
    return { key: exactHits[0], matchType: 'ambiguous', matchedKeys: exactHits, displayRef };
  }

  // 2. Strip Chinese/descriptive parenthetical notes (e.g. "R_d (阻尼)", "Q1 (路径切管)", "CX1 (差模)")
  const cleaned = stripRefNotes(displayRef);
  if (cleaned && cleaned !== displayRef) {
    const strippedHits = findByNorm(cleaned);
    if (strippedHits.length === 1) {
      const key = strippedHits[0];
      return {
        key,
        matchType: key.includes(' / ') && normalizePartRef(key) !== normalizePartRef(cleaned) ? 'group' : 'alias',
        matchedKeys: strippedHits,
        displayRef,
      };
    }
    if (strippedHits.length > 1) {
      return { key: strippedHits[0], matchType: 'ambiguous', matchedKeys: strippedHits, displayRef };
    }
  }

  // 3. Split on "/", "·", or whitespace and try refdes tokens (e.g. "PTC1 / 10Ω", "U1 TL431", "RL / 继电器", "K1 线圈")
  const parts = cleaned
    .split(/[\s/·]+/)
    .map((tok) => tok.trim())
    .filter((tok) => /^[A-Za-z][A-Za-z0-9_]*$/.test(tok));
  for (const tok of parts) {
    const tokHits = findByNorm(tok);
    if (tokHits.length === 1) {
      return {
        key: tokHits[0],
        matchType: tokHits[0].includes(' / ') ? 'group' : 'alias',
        matchedKeys: tokHits,
        displayRef,
      };
    }
  }

  // 4. Sub-unit fallback (e.g. "U1A" -> "U1", "D1B" -> "D1", "C2A" -> "C2")
  const subUnitMatch = cleaned.match(/^([A-Za-z]+\d+)[A-Da-d]$/);
  if (subUnitMatch) {
    const baseHits = findByNorm(subUnitMatch[1]);
    if (baseHits.length === 1) {
      return { key: baseHits[0], matchType: 'alias', matchedKeys: baseHits, displayRef };
    }
  }

  // 5. KeyPart card alias lookup (handles IC models & value labels like "INA180" -> "U1", "LM393" -> "U1", "SM712" -> "TVS", "49.9Ω 1%" -> "R_TERM")
  const searchLabels = Array.from(new Set([displayRef, cleaned, ...fallbackLabels].filter(Boolean)));
  const cardByText = keyParts.find((kp) =>
    searchLabels.some(
      (lbl) =>
        kp.part.toUpperCase().includes(lbl.toUpperCase()) ||
        (kp.value ?? '').toUpperCase().includes(lbl.toUpperCase())
    )
  );
  const owningCard = findMatchingKeyPart(searchLabels, keyParts) ?? cardByText ?? null;
  if (owningCard) {
    const cardHeading = stripRefNotes(owningCard.part);
    const cardTokens = extractPartMatchTokens(cardHeading, owningCard.value ?? '').primary;
    const cardHits = deepKeys.filter((k) =>
      k.split(' / ').some((seg) => {
        const segNorm = normalizePartRef(seg);
        return (
          segNorm === normalizePartRef(cardHeading) ||
          cardTokens.some((tok) => normalizePartRef(tok) === segNorm)
        );
      })
    );
    if (cardHits.length === 1) {
      return { key: cardHits[0], matchType: 'alias', matchedKeys: cardHits, displayRef };
    }
  }

  // 6. Specific safe domain fallbacks ("CF3_LED" -> "LED1", "LED" -> "U_OPTO" / "LED1", "49.9Ω 1%" -> "R_TERM")
  if (/LED/i.test(cleaned)) {
    const ledHits = deepKeys.filter((k) => /LED|OPTO/i.test(k));
    if (ledHits.length === 1) {
      return { key: ledHits[0], matchType: 'alias', matchedKeys: ledHits, displayRef };
    }
  }
  if (/Ω|OHM/i.test(cleaned)) {
    const termHits = deepKeys.filter((k) => normalizePartRef(k) === 'RTERM');
    if (termHits.length === 1) {
      return { key: termHits[0], matchType: 'alias', matchedKeys: termHits, displayRef };
    }
  }

  return { key: null, matchType: 'none', matchedKeys: [], displayRef };
}
