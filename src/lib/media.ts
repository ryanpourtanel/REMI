import { useQuery } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from './supabase';

export type Bucket = 'daily-photos' | 'memories';

export interface PickedImage {
  uri: string;
  width: number;
  height: number;
}

/** Ouvre l'appareil photo (source 'camera') ou la galerie. Retourne null si annulé. */
export async function pickImage(source: 'camera' | 'library'): Promise<PickedImage | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error("Rémi a besoin de l'appareil photo. Autorise-le dans les réglages.");
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: 'images',
    quality: 1,
    exif: false, // aucune métadonnée (dont la position GPS) n'est conservée
  };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;
  const a = result.assets[0];
  return { uri: a.uri, width: a.width, height: a.height };
}

/**
 * Compresse (1600 px max, JPEG 0,8 — ré-encodage qui supprime les EXIF) puis envoie dans le dossier
 * privé du couple. Retourne le chemin de stockage.
 */
export async function uploadImage(
  bucket: Bucket,
  coupleId: string,
  userId: string,
  image: PickedImage,
): Promise<{ path: string; width: number; height: number }> {
  const longest = Math.max(image.width, image.height);
  const resize = longest > 1600 ? [{ resize: image.width >= image.height ? { width: 1600 } : { height: 1600 } }] : [];
  const out = await manipulateAsync(image.uri, resize, { compress: 0.8, format: SaveFormat.JPEG });
  const body = await new File(out.uri).arrayBuffer();
  const path = `${coupleId}/${userId}/${randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return { path, width: out.width, height: out.height };
}

export async function removeImage(bucket: Bucket, path: string) {
  await supabase.storage.from(bucket).remove([path]);
}

const SIGNED_TTL = 60 * 60; // 1 h

/** URL signée temporaire, mise en cache 50 min. Le chemin sert de clé de cache d'image. */
export function useSignedUrl(bucket: Bucket, path: string | null | undefined) {
  return useQuery({
    queryKey: ['signed-url', bucket, path],
    enabled: Boolean(path),
    staleTime: 50 * 60 * 1000,
    gcTime: 55 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path!, SIGNED_TTL);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}
