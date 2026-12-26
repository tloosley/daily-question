/**
 * Gives the person a file. Phones get the share sheet, because an app on the Home Screen has no
 * download list. Returns false if they closed it without choosing anywhere.
 */
export async function offerFile(name: string, contents: string): Promise<boolean> {
  const file = new File([contents], name, { type: 'application/json' });
  const isPhone = window.matchMedia('(pointer: coarse)').matches;
  // Checked in this order because older browsers do not have canShare at all.
  if (isPhone && 'canShare' in navigator && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false;
      // Sharing was refused, perhaps because preparing the file took too long. Download instead.
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
