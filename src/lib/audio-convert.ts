// Conversão de áudio no navegador para o servidor transcrever só com a
// chave NVIDIA: MP3/M4A/WebM/AAC/AMR (e vídeo que o navegador decodifica)
// viram WAV PCM 16-bit, mono, 16 kHz — formato que o ASR aceita.

export const MAX_CONVERT_BYTES = 100 * 1024 * 1024;
export const MAX_CONVERT_SECONDS = 60 * 60;
const TARGET_SAMPLE_RATE = 16000;

const CONVERT_EXTENSIONS = ["mp3", "m4a", "webm", "aac", "amr", "mp4", "mov", "mkv", "avi"];

export function needsAudioConversion(file: File): boolean {
  const type = (file.type || "").toLowerCase();
  if (/(wav|ogg|opus|flac)/.test(type)) return false;
  if (type.startsWith("audio/") || type.startsWith("video/")) return true;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return CONVERT_EXTENSIONS.includes(extension);
}

export function encodeWavPcm16(samples: Float32Array, sampleRate = TARGET_SAMPLE_RATE): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export async function convertToWav16k(
  file: File,
  onProgress?: (label: string) => void,
): Promise<File> {
  if (file.size > MAX_CONVERT_BYTES)
    throw new Error(
      "Este áudio passa de 100 MB e não cabe na conversão do aparelho. Envie uma versão menor, divida em partes ou grave pelo aplicativo.",
    );
  const AudioCtor =
    window.AudioContext ?? (window as unknown as Record<string, unknown>).webkitAudioContext;
  if (!AudioCtor)
    throw new Error(
      "Este navegador não converte áudio. Grave pelo aplicativo ou envie o arquivo em WAV, OGG, OPUS ou FLAC.",
    );
  onProgress?.("Convertendo áudio…");
  const context = new (AudioCtor as typeof AudioContext)();
  try {
    const decoded = await context.decodeAudioData(await file.arrayBuffer());
    if (decoded.duration > MAX_CONVERT_SECONDS)
      throw new Error(
        "Este áudio passa de 1 hora e não cabe na conversão do aparelho. Divida em partes de até 1 hora ou grave pelo aplicativo.",
      );
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) =>
      decoded.getChannelData(i),
    );
    const ratio = decoded.sampleRate / TARGET_SAMPLE_RATE;
    const outputLength = Math.floor(decoded.length / ratio);
    const mono = new Float32Array(outputLength);
    const chunk = TARGET_SAMPLE_RATE * 10;
    for (let start = 0; start < outputLength; start += chunk) {
      const end = Math.min(outputLength, start + chunk);
      for (let i = start; i < end; i++) {
        const position = i * ratio;
        const index = Math.floor(position);
        const fraction = position - index;
        let sum = 0;
        for (const channel of channels) {
          const current = channel[index] ?? 0;
          const next = channel[index + 1] ?? current;
          sum += current + (next - current) * fraction;
        }
        mono[i] = sum / channels.length;
      }
      onProgress?.(`Convertendo áudio… ${Math.round((end / outputLength) * 100)}%`);
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
    const wav = encodeWavPcm16(mono);
    const baseName = file.name.replace(/\.[^.]+$/, "") || "audio";
    return new File([wav], `${baseName}.wav`, { type: "audio/wav" });
  } catch (error) {
    if (error instanceof Error && /100 MB|1 hora/.test(error.message)) throw error;
    throw new Error(
      "Este navegador não conseguiu ler o áudio deste arquivo. Grave pelo aplicativo ou envie em MP3, M4A, WAV, OGG, OPUS ou FLAC.",
    );
  } finally {
    void context.close().catch(() => undefined);
  }
}
