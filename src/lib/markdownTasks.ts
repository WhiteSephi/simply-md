const FENCE_RE = /^ {0,3}(`{3,}|~{3,})/;
const TASK_LINE_RE = /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\](?:\s|$))/;

export function toggleTaskCheckbox(markdown: string, checkboxIndex: number): string {
  if (checkboxIndex < 0) {
    return markdown;
  }

  const lines = markdown.split('\n');
  let activeFence: string | null = null;
  let currentIndex = 0;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const lineWithoutCr = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
    const fenceMatch = lineWithoutCr.match(FENCE_RE);

    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!activeFence) {
        activeFence = marker;
      } else if (marker[0] === activeFence[0] && marker.length >= activeFence.length) {
        activeFence = null;
      }
      continue;
    }

    if (activeFence) {
      continue;
    }

    const taskMatch = rawLine.match(TASK_LINE_RE);
    if (!taskMatch) {
      continue;
    }

    if (currentIndex === checkboxIndex) {
      const nextMark = taskMatch[2] === ' ' ? 'x' : ' ';
      lines[i] = rawLine.replace(TASK_LINE_RE, `$1${nextMark}$3`);
      return lines.join('\n');
    }

    currentIndex += 1;
  }

  return markdown;
}
