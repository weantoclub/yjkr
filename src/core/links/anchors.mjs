/**
 * Derive GitHub-flavored Markdown heading anchors for a document.
 * Rules: strip markdown formatting/inline code, lowercase, remove punctuation
 * except hyphens and Unicode letters/digits, convert whitespace to hyphens.
 */
export function headingToAnchor(heading, used = new Set()) {
  const normalized = String(heading ?? '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_~]+/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  const base = normalized || 'section';
  let candidate = base;
  let counter = 2;
  while (used.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  used.add(candidate);
  return candidate;
}
