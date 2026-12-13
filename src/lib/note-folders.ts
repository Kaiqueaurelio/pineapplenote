// Pastas, emoji personalizado, fontes extras e preferências das notas.
//
// O banco atual não tem colunas para pasta/emoji/fonte extra (a migration em
// supabase/migrations/20261213170000_note_folders_sources.sql cria isso no
// painel). Até ela ser aplicada, tudo funciona com persistência local por
// usuário neste aparelho — funcional de verdade, sem quebrar o app.

export type NoteFolder = { id: string; name: string; createdAt: string };

export type ExtraSource = {
  /** id da linha em study_materials que guarda a fonte extra */
  childId: string;
  title: string;
  sourceType: string;
  storagePath: string;
  addedAt: string;
  /** true quando o conteúdo já foi incorporado ao resumo/transcrição da nota */
  merged: boolean;
};

type Store = {
  folders: NoteFolder[];
  assignments: Record<string, string>; // materialId -> folderId
  emojis: Record<string, string>; // materialId -> emoji
  extraSources: Record<string, ExtraSource[]>; // materialId -> fontes
  languages: Record<string, string>; // materialId -> idioma escolhido
};

const emptyStore = (): Store => ({
  folders: [],
  assignments: {},
  emojis: {},
  extraSources: {},
  languages: {},
});

function key(userId: string) {
  return `pineapple-note-organization-${userId}`;
}

export function loadStore(userId: string): Store {
  try {
    const raw = localStorage.getItem(key(userId));
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<Store>;
    return {
      folders: Array.isArray(parsed.folders) ? parsed.folders : [],
      assignments: parsed.assignments ?? {},
      emojis: parsed.emojis ?? {},
      extraSources: parsed.extraSources ?? {},
      languages: parsed.languages ?? {},
    };
  } catch {
    return emptyStore();
  }
}

function saveStore(userId: string, store: Store) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(store));
  } catch {
    // Armazenamento cheio/indisponível: a tela continua funcionando em memória.
  }
  window.dispatchEvent(new CustomEvent("pineapple-folders-changed"));
}

export function listFolders(userId: string): NoteFolder[] {
  return loadStore(userId).folders;
}

export function createFolder(userId: string, name: string): NoteFolder {
  const store = loadStore(userId);
  const folder: NoteFolder = {
    id: crypto.randomUUID(),
    name: name.trim().slice(0, 60),
    createdAt: new Date().toISOString(),
  };
  store.folders.push(folder);
  saveStore(userId, store);
  return folder;
}

export function renameFolder(userId: string, folderId: string, name: string) {
  const store = loadStore(userId);
  store.folders = store.folders.map((folder) =>
    folder.id === folderId ? { ...folder, name: name.trim().slice(0, 60) } : folder,
  );
  saveStore(userId, store);
}

export function deleteFolder(userId: string, folderId: string) {
  const store = loadStore(userId);
  store.folders = store.folders.filter((folder) => folder.id !== folderId);
  for (const materialId of Object.keys(store.assignments)) {
    if (store.assignments[materialId] === folderId) delete store.assignments[materialId];
  }
  saveStore(userId, store);
}

export function folderOf(userId: string, materialId: string): string | null {
  return loadStore(userId).assignments[materialId] ?? null;
}

export function assignFolder(userId: string, materialId: string, folderId: string | null) {
  const store = loadStore(userId);
  if (folderId) store.assignments[materialId] = folderId;
  else delete store.assignments[materialId];
  saveStore(userId, store);
}

export function assignmentsMap(userId: string): Record<string, string> {
  return loadStore(userId).assignments;
}

export function emojiOverride(userId: string, materialId: string): string | null {
  return loadStore(userId).emojis[materialId] ?? null;
}

export function setEmojiOverride(userId: string, materialId: string, emoji: string | null) {
  const store = loadStore(userId);
  if (emoji) store.emojis[materialId] = emoji;
  else delete store.emojis[materialId];
  saveStore(userId, store);
}

export function extraSourcesOf(userId: string, materialId: string): ExtraSource[] {
  return loadStore(userId).extraSources[materialId] ?? [];
}

export function addExtraSource(userId: string, materialId: string, source: ExtraSource) {
  const store = loadStore(userId);
  const list = store.extraSources[materialId] ?? [];
  if (!list.some((item) => item.childId === source.childId)) list.push(source);
  store.extraSources[materialId] = list;
  saveStore(userId, store);
}

export function updateExtraSource(
  userId: string,
  materialId: string,
  childId: string,
  patch: Partial<ExtraSource>,
) {
  const store = loadStore(userId);
  store.extraSources[materialId] = (store.extraSources[materialId] ?? []).map((item) =>
    item.childId === childId ? { ...item, ...patch } : item,
  );
  saveStore(userId, store);
}

export function removeExtraSource(userId: string, materialId: string, childId: string) {
  const store = loadStore(userId);
  store.extraSources[materialId] = (store.extraSources[materialId] ?? []).filter(
    (item) => item.childId !== childId,
  );
  saveStore(userId, store);
}

export function languageOf(userId: string, materialId: string): string {
  return loadStore(userId).languages[materialId] ?? defaultLanguage(userId);
}

export function setMaterialLanguage(userId: string, materialId: string, language: string) {
  const store = loadStore(userId);
  store.languages[materialId] = language;
  saveStore(userId, store);
}

/** Idioma padrão das notas (Configurações). "auto" = detectar automaticamente. */
export function defaultLanguage(userId: string): string {
  return localStorage.getItem(`pineapple-default-language-${userId}`) ?? "auto";
}

export function setDefaultLanguage(userId: string, language: string) {
  localStorage.setItem(`pineapple-default-language-${userId}`, language);
}

export type RecordingPrefs = { echoCancellation: boolean; noiseSuppression: boolean };

export function recordingPrefs(userId: string): RecordingPrefs {
  try {
    const raw = localStorage.getItem(`pineapple-recording-prefs-${userId}`);
    if (raw) return { echoCancellation: true, noiseSuppression: true, ...JSON.parse(raw) };
  } catch {
    /* usa o padrão */
  }
  return { echoCancellation: true, noiseSuppression: true };
}

export function setRecordingPrefs(userId: string, prefs: RecordingPrefs) {
  localStorage.setItem(`pineapple-recording-prefs-${userId}`, JSON.stringify(prefs));
}
