export type BodyBlock = { kind: 'paragraph'; text: string } | { kind: 'list'; items: string[] };

const BULLET = /^\s*[-*•]\s+/;

export function bodyBlocks(body: string): BodyBlock[] {
  return body
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block): BodyBlock => {
      const lines = block.split('\n').map((line) => line.trim());
      if (lines.every((line) => BULLET.test(line)))
        return { kind: 'list', items: lines.map((line) => line.replace(BULLET, '')) };
      return { kind: 'paragraph', text: lines.join(' ') };
    });
}
