let clearTimer = null;

/**
 * Copies text to clipboard and optionally clears it after clearAfterMs if unchanged.
 */
export async function copySensitiveText(value, clearAfterMs = 30000) {
  if (!value) return false;
  if (!navigator.clipboard?.writeText) {
    throw new Error('Clipboard API unavailable.');
  }

  await navigator.clipboard.writeText(value);

  if (clearTimer) {
    clearTimeout(clearTimer);
    clearTimer = null;
  }

  if (clearAfterMs > 0) {
    clearTimer = setTimeout(async () => {
      try {
        if (navigator.clipboard?.readText) {
          const current = await navigator.clipboard.readText();
          if (current === value) {
            await navigator.clipboard.writeText('');
          }
        } else {
          await navigator.clipboard.writeText('');
        }
      } catch {
        // Ignore background clipboard permission restrictions
      }
    }, clearAfterMs);
  }

  return true;
}
