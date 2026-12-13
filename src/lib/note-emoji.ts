// Emoji visual de cada nota, derivado de forma determinística do título e do
// tipo de fonte — sem coluna nova no banco. O abacaxi é o mascote da casa.
const NOTE_EMOJIS = [
  "🍍",
  "📚",
  "🧠",
  "🔬",
  "🧮",
  "🌍",
  "🎨",
  "💻",
  "📖",
  "✏️",
  "🧪",
  "📐",
  "🎵",
  "🏛️",
  "💡",
  "🌱",
];

export function noteEmoji(title: string, sourceType?: string): string {
  const seed = `${sourceType ?? ""}:${title}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return NOTE_EMOJIS[hash % NOTE_EMOJIS.length] ?? "🍍";
}

export function sourceEmoji(sourceType: string): string {
  if (sourceType === "audio") return "🎙️";
  if (sourceType === "video") return "🎬";
  if (sourceType === "url") return "🔗";
  return "📄";
}

export function sourceLabel(sourceType: string): string {
  if (sourceType === "audio") return "Áudio";
  if (sourceType === "video") return "Vídeo";
  if (sourceType === "url") return "Link da web";
  return "Documento";
}
