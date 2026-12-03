import { SLIP_IMAGE_MAX_BYTES, SLIP_IMAGE_RESIZE_TO, SLIP_PDF_MAX_BYTES } from '@lms/shared';
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export interface SlipFile {
  uri: string;
  name: string;
  type: 'image/jpeg' | 'application/pdf';
  /** Bytes, when the platform reports it. */
  size?: number;
  isImage: boolean;
}

export class SlipError extends Error {}

/**
 * Photos: shrunk to ≤ SLIP_IMAGE_RESIZE_TO px and re-encoded as JPEG on the phone (≈100–500 KB). Re-encoding
 * also drops hidden metadata such as GPS location. PDFs: size-checked here; the server inspects contents.
 */
async function compressPhoto(asset: ImagePicker.ImagePickerAsset): Promise<SlipFile> {
  const longest = Math.max(asset.width, asset.height);
  const ctx = ImageManipulator.manipulate(asset.uri);
  if (longest > SLIP_IMAGE_RESIZE_TO) {
    ctx.resize(asset.width >= asset.height ? { width: SLIP_IMAGE_RESIZE_TO } : { height: SLIP_IMAGE_RESIZE_TO });
  }
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
  return { uri: saved.uri, name: 'slip.jpg', type: 'image/jpeg', isImage: true };
}

export async function takePhoto(): Promise<SlipFile | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new SlipError('Allow camera access to take a photo of your slip.');
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  return res.canceled || !res.assets[0] ? null : compressPhoto(res.assets[0]);
}

export async function choosePhoto(): Promise<SlipFile | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  return res.canceled || !res.assets[0] ? null : compressPhoto(res.assets[0]);
}

export async function choosePdf(): Promise<SlipFile | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
  const doc = res.canceled ? undefined : res.assets[0];
  if (!doc) return null;
  if (doc.size && doc.size > SLIP_PDF_MAX_BYTES) {
    throw new SlipError(`PDFs must be ${SLIP_PDF_MAX_BYTES / 1024 / 1024} MB or smaller. Take a photo of the slip instead.`);
  }
  return { uri: doc.uri, name: doc.name || 'slip.pdf', type: 'application/pdf', size: doc.size, isImage: false };
}

export const PHOTO_LIMIT_MB = SLIP_IMAGE_MAX_BYTES / 1024 / 1024;
export const PDF_LIMIT_MB = SLIP_PDF_MAX_BYTES / 1024 / 1024;
