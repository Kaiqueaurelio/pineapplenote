export const NOTE_LANGUAGES = [
  { value: "auto", label: "Detectar automaticamente" },
  { value: "Português (Brasil)", label: "Português (Brasil)" },
  { value: "English", label: "Inglês" },
  { value: "Español", label: "Espanhol" },
  { value: "Français", label: "Francês" },
  { value: "Deutsch", label: "Alemão" },
  { value: "Italiano", label: "Italiano" },
  { value: "日本語", label: "Japonês" },
  { value: "한국어", label: "Coreano" },
  { value: "中文", label: "Chinês" },
  { value: "العربية", label: "Árabe" },
  { value: "हिन्दी", label: "Hindi" },
  { value: "Русский", label: "Russo" },
] as const;

export const TRANSLATE_LANGUAGES = NOTE_LANGUAGES.filter((item) => item.value !== "auto");
