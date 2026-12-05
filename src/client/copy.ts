import { useEffect, useRef, useState } from 'react';

const copiedFlashMs = 1500;

/**
 * Copies text to the clipboard. `copied` is true for a moment after each copy, so the
 * button can show that the copy worked. Each copy starts the moment again.
 *
 * The clipboard API only works on HTTPS and localhost. Elsewhere `canCopy` is false,
 * and the user selects the text.
 */
export function useCopy(): { canCopy: boolean; copied: boolean; copy: (text: string) => void } {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<number>(undefined);

  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  const copy = (text: string) =>
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      window.clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => setCopied(false), copiedFlashMs);
    });

  return { canCopy: !!navigator.clipboard, copied, copy };
}
