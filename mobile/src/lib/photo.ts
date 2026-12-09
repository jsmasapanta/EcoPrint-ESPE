import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * Abre la galería, recorta cuadrado y reduce la foto antes de subirla
 * (una foto de 12 MP pesaría varios MB; a 480 px queda en ~40 KB).
 * Devuelve un data URL JPEG o null si el usuario canceló.
 */
export async function pickPhoto(width = 480): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (r.canceled || !r.assets?.length) return null;
  const ctx = ImageManipulator.manipulate(r.assets[0].uri);
  ctx.resize({ width, height: null });
  const ref = await ctx.renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
  if (!out.base64) throw new Error('No se pudo procesar la foto');
  return `data:image/jpeg;base64,${out.base64}`;
}
