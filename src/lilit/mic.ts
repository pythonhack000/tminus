export type Take = { blob: Blob; mime: string };
export type Mic = { stop(): Promise<Take | null>; cancel(): void; level(): number };

// Chrome and Telegram on Android write webm/opus, Safari and Telegram on iPhone write AAC in mp4.
const TYPES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];

const SPEECH_BITS = 48_000; // speech needs no more, and ten minutes of it still go through a bad network and into the bucket
const SPEECH = 7; // brings ordinary speech close to 1

/** Starts recording from the microphone. stop() gives the sound, or null when nothing was recorded. */
export async function openMic(): Promise<Mic> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const asked = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, { audioBitsPerSecond: SPEECH_BITS, ...(asked && { mimeType: asked }) });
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
      const done = () => {
        release();
        const mime = rec.mimeType || asked || 'audio/webm';
        resolve(chunks.length ? { blob: new Blob(chunks, { type: mime }), mime } : null);
      };
      // A phone call ends it before he does; what he said until then is here already.
      if (rec.state === 'inactive') { done(); return; }
      rec.onstop = done;
      rec.stop();
    }),
    cancel: () => {
      rec.onstop = release;
      if (rec.state !== 'inactive') rec.stop();
    },
  };
}
