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

/** Collect all heading anchors in a Markdown document, including an explicit <a id="...">. */
export function extractAnchors(content) {
  const anchors = new Set();
  const used = new Set();
  const lines = String(content ?? '').split(/\r?\n/);
  let inFence = false;
  let fenceChar = '';

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      if (!inFence) {
        inFence = true;
        fenceChar = fenceMatch[1][0];
      } else if (fenceMatch[1][0] === fenceChar) {
        inFence = false;
      }
      continue;
    }
    if (inFence) continue;

    for (const match of line.matchAll(/<a\s+[^>]*\bid\s*=\s*["']([^"']+)["'][^>]*>/gi)) {
      anchors.add(match[1].toLowerCase());
    }
    const heading = line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/);
    if (heading) {
      anchors.add(headingToAnchor(heading[1], used));
    }
  }
  return anchors;
}
