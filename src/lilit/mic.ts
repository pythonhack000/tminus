export type Take = { blob: Blob; mime: string };
export type Mic = { stop(): Promise<Take | null>; cancel(): void; level(): number };

// Chrome and Telegram on Android write webm/opus, Safari and Telegram on iPhone write AAC in mp4.
const TYPES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];

const SPEECH = 7; // brings ordinary speech close to 1

/** Starts recording from the microphone. stop() gives the sound, or null when nothing was recorded. */
export async function openMic(): Promise<Mic> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const asked = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, asked ? { mimeType: asked } : undefined);
  const chunks: Blob[] = [];
  const room = new AudioContext(), ear = room.createAnalyser(), wave = new Float32Array(ear.fftSize);
  room.createMediaStreamSource(stream).connect(ear);
  const release = () => {
    stream.getTracks().forEach((t) => t.stop());
    void room.close();
  };
  rec.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  rec.start();
  return {
    /** How loud it is right now, 0 to 1. */
    level: () => {
      ear.getFloatTimeDomainData(wave);
      return Math.min(1, Math.sqrt(wave.reduce((a, v) => a + v * v, 0) / wave.length) * SPEECH);
    },
    stop: () => new Promise((resolve) => {
      rec.onstop = () => {
        release();
        const mime = rec.mimeType || asked || 'audio/webm';
        resolve(chunks.length ? { blob: new Blob(chunks, { type: mime }), mime } : null);
      };
      rec.stop();
    }),
    cancel: () => {
      rec.onstop = release;
      if (rec.state !== 'inactive') rec.stop();
    },
  };
}
