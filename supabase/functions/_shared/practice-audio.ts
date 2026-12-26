export const recordingSeconds = 15;
export const recordingSampleRate = 16000;
export const recordingByteLimit = 44 + recordingSeconds * recordingSampleRate * 2;

export function recordingWave(samples: Float32Array) {
  const size = Math.min(samples.length, recordingSeconds * recordingSampleRate);
  const bytes = new Uint8Array(44 + size * 2);
  const wave = new DataView(bytes.buffer);
  const tag = (offset: number, text: string) => bytes.set(new TextEncoder().encode(text), offset);
  tag(0, 'RIFF');
  wave.setUint32(4, bytes.length - 8, true);
  tag(8, 'WAVEfmt ');
  wave.setUint32(16, 16, true);
  wave.setUint16(20, 1, true);
  wave.setUint16(22, 1, true);
  wave.setUint32(24, recordingSampleRate, true);
  wave.setUint32(28, recordingSampleRate * 2, true);
  wave.setUint16(32, 2, true);
  wave.setUint16(34, 16, true);
  tag(36, 'data');
  wave.setUint32(40, bytes.length - 44, true);
  for (let i = 0; i < size; i++)
    wave.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true);
  return bytes;
}

// Accept only our canonical mono PCM WAV. Duration comes from validated samples, not client metadata.
export function recordingDuration(buffer: ArrayBuffer) {
  if (buffer.byteLength < 46 || buffer.byteLength > recordingByteLimit || buffer.byteLength % 2) return null;
  const wave = new DataView(buffer);
  const dataBytes = buffer.byteLength - 44;
  if (
    wave.getUint32(0) !== 0x52494646 || // RIFF
    wave.getUint32(4, true) !== buffer.byteLength - 8 ||
    wave.getUint32(8) !== 0x57415645 || // WAVE
    wave.getUint32(12) !== 0x666d7420 || // fmt
    wave.getUint32(16, true) !== 16 ||
    wave.getUint16(20, true) !== 1 ||
    wave.getUint16(22, true) !== 1 ||
    wave.getUint32(24, true) !== recordingSampleRate ||
    wave.getUint32(28, true) !== recordingSampleRate * 2 ||
    wave.getUint16(32, true) !== 2 ||
    wave.getUint16(34, true) !== 16 ||
    wave.getUint32(36) !== 0x64617461 || // data
    wave.getUint32(40, true) !== dataBytes
  )
    return null;
  return dataBytes / (recordingSampleRate * 2);
}
