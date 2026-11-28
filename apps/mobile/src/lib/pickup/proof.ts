import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { fromByteArray, toByteArray } from 'base64-js';
import { proofResize, stripJpegMetadata } from './proof-metadata';
import { tr } from '../i18n';

export async function prepareProofImage(uri: string, width: number, height: number) {
  const resize = proofResize(width, height);
  const result = await manipulateAsync(uri, resize ? [{ resize }] : [], { compress: 0.65, format: SaveFormat.JPEG, base64: true });
  if (!result.base64) throw new Error(tr('The proof photo could not be prepared.'));
  return { ...result, base64: fromByteArray(stripJpegMetadata(toByteArray(result.base64))), quality: 0.65, exifStripped: true };
}

