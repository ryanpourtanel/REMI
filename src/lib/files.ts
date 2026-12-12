import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Lit un fichier local (résultat de l'appareil photo, du recadrage…) en mémoire. */
export async function readLocalFile(uri: string): Promise<ArrayBuffer> {
  return new File(uri).arrayBuffer();
}

/** Enregistre un texte dans un fichier et ouvre la feuille de partage du système. */
export async function saveAndShare(filename: string, content: string, mimeType: string) {
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create();
  file.write(content);
  if (!(await Sharing.isAvailableAsync())) throw new Error("Le partage de fichiers n'est pas disponible sur cet appareil.");
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: 'Exporter nos souvenirs' });
}
