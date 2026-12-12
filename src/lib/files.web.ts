/** Web : l'image choisie est une URL blob/data, lisible directement. */
export async function readLocalFile(uri: string): Promise<ArrayBuffer> {
  const res = await fetch(uri);
  return res.arrayBuffer();
}

/** Web : téléchargement direct du fichier (ou partage natif s'il est disponible, ex. iPhone). */
export async function saveAndShare(filename: string, content: string, mimeType: string) {
  const file = new File([content], filename, { type: mimeType });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'Nos souvenirs' });
      return;
    } catch {
      // annulé ou refusé : on bascule sur le téléchargement
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
