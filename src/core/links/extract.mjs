/** Extract internal Markdown links and image references from article content. */
export function extractLinks(content) {
  const links = [];
  const lines = String(content ?? '').split(/\r?\n/);
  let inFence = false;
  let fenceChar = '';

  for (const [lineIndex, line] of lines.entries()) {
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

    // Strip inline code spans so links inside `code` are not treated as real links.
    const cleanLine = line.replace(/`[^`]*`/g, ' ');
    for (const match of cleanLine.matchAll(/(!?)\[([^\]]*)\]\(\s*(<[^>]+>|[^\s)]+)(?:\s+["'][^"']*["'])?\s*\)/g)) {
      const isImage = match[1] === '!';
      const text = match[2].trim();
      const rawTarget = match[3].replace(/^<|>$/g, '').trim();
      if (!rawTarget) continue;
      links.push({
        raw: rawTarget,
        text,
        isImage,
        line: lineIndex + 1,
      });
    }
    // Reference-style definitions: [label]: target
    for (const match of cleanLine.matchAll(/^\s{0,3}\[([^\]]+)\]:\s*(<[^>]+>|\S+)/g)) {
      links.push({
        raw: match[2].replace(/^<|>$/g, ''),
        text: match[1].trim(),
        isImage: false,
        line: lineIndex + 1,
        reference: true,
      });
    }
  }
  return links;
}

/** True for absolute URLs, protocol-relative URLs, and mailto-style links. */
export function isExternalTarget(target) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(String(target ?? '').trim());
}
