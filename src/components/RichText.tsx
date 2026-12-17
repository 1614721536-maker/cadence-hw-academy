import React from 'react';

/**
 * Lightweight, XSS-safe inline text renderer (zero dangerouslySetInnerHTML).
 * Converts **bold** and `inline code` markers inside curated data strings into
 * styled React nodes so raw Markdown syntax never leaks onto the screen.
 */
export const RichText: React.FC<{ text: string }> = ({ text }) => {
  if (!text.includes('**') && !text.includes('`')) {
    return <>{text}</>;
  }

  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <>
      {tokens.map((tok, idx) => {
        if (!tok) return null;
        if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
          return (
            <strong key={idx} style={{ color: 'var(--text)', fontWeight: 700 }}>
              {tok.slice(2, -2)}
            </strong>
          );
        }
        if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
          return (
            <code key={idx} className="inline-code">
              {tok.slice(1, -1)}
            </code>
          );
        }
        return <React.Fragment key={idx}>{tok}</React.Fragment>;
      })}
    </>
  );
};
