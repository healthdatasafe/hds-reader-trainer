/**
 * A document picked from the local disk. Its bytes stay in memory: nothing is uploaded (the Reader transport comes
 * later, from hds-reader-ui). Synthetic charts or the anonymised D38 tables only (plan 128 D38/D45).
 */
export interface IntakeDocument {
  name: string;
  mediaType: AcceptedMediaType;
  size: number;
  bytes: Uint8Array;
  /** An object URL for the preview, null where the browser has none; revoked with `releaseDocument` */
  previewUrl: string | null;
}

export const ACCEPTED_MEDIA_TYPES = ['image/png', 'image/jpeg', 'application/pdf'] as const;
export type AcceptedMediaType = typeof ACCEPTED_MEDIA_TYPES[number];

const BY_EXTENSION: Record<string, AcceptedMediaType> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  pdf: 'application/pdf'
};

/** The accepted media type of a file, from its type, else its extension; null when not accepted */
export function mediaTypeOf (file: { name: string; type: string }): AcceptedMediaType | null {
  if ((ACCEPTED_MEDIA_TYPES as readonly string[]).includes(file.type)) return file.type as AcceptedMediaType;
  if (file.type !== '') return null;
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  return BY_EXTENSION[ext] ?? null;
}

async function readBytes (file: File): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') return new Uint8Array(await file.arrayBuffer());
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

export async function intakeDocument (file: File): Promise<IntakeDocument | null> {
  const mediaType = mediaTypeOf(file);
  if (mediaType == null) return null;
  const bytes = await readBytes(file);
  const previewUrl = typeof URL.createObjectURL === 'function'
    ? URL.createObjectURL(new Blob([bytes as BlobPart], { type: mediaType }))
    : null;
  return { name: file.name, mediaType, size: bytes.byteLength, bytes, previewUrl };
}

export function releaseDocument (doc: IntakeDocument | null): void {
  if (doc?.previewUrl != null && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(doc.previewUrl);
}
