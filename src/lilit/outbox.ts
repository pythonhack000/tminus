/** One thing he said, typed or photographed. It has its name and its hour from the phone, so it can be sent again and stay one. */
export type Said = { id: string; at: string; text?: string; voice?: { blob: Blob; mime: string; duration: number }; photo?: Blob };

const SHELF = 'said';

/*
 * What he said stands here until the server has it: no network, a closed app or a dead server lose nothing.
 */
function open(): Promise<IDBDatabase> {
  return new Promise((done, failed) => {
    const asked = indexedDB.open('ebatoria', 1);
    asked.onupgradeneeded = () => { asked.result.createObjectStore(SHELF, { keyPath: 'id' }); };
    asked.onsuccess = () => done(asked.result);
    asked.onerror = () => failed(asked.error);
  });
}

async function shelf<T>(mode: IDBTransactionMode, job: (said: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((done, failed) => {
      const deal = db.transaction(SHELF, mode), asked = job(deal.objectStore(SHELF));
      deal.oncomplete = () => done(asked.result);
      deal.onabort = () => failed(deal.error);
      deal.onerror = () => failed(deal.error);
    });
  } finally {
    db.close();
  }
}

export const put = (said: Said): Promise<unknown> => shelf('readwrite', (s) => s.put(said));
export const drop = (id: string): Promise<unknown> => shelf('readwrite', (s) => s.delete(id));
/** Everything not sent yet, the oldest first. */
export const left = async (): Promise<Said[]> => (await shelf<Said[]>('readonly', (s) => s.getAll())).sort((a, b) => a.at.localeCompare(b.at));

const LONGEST_SIDE = 1600, QUALITY = 0.85;
/** A photo small enough to send over a bad connection and still large enough to read a receipt on. */
export async function shrink(photo: Blob): Promise<Blob> {
  const image = await createImageBitmap(photo);
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height)), canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((done, failed) => { canvas.toBlob((small) => (small ? done(small) : failed(new Error('photo not shrunk'))), 'image/jpeg', QUALITY); });
}
