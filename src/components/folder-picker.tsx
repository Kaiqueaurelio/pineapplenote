import { Check, FolderPlus, Pencil, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
  createFolder,
  deleteFolder,
  listFolders,
  renameFolder,
  type NoteFolder,
} from "@/lib/note-folders";

/**
 * Menu de pastas no padrão da referência: busca, lista com contagem,
 * criar nova pasta, renomear e excluir. Usado na home (filtrar) e na
 * nota (adicionar à pasta).
 */
export function FolderMenu({
  userId,
  counts,
  selectedId,
  allowAll = false,
  onSelect,
  onChanged,
}: {
  userId: string;
  /** folderId -> quantidade de notas */
  counts: Record<string, number>;
  /** null = todas/sem pasta */
  selectedId: string | null;
  allowAll?: boolean;
  onSelect: (folderId: string | null) => void;
  onChanged?: () => void;
}) {
  const [folders, setFolders] = useState<NoteFolder[]>(() => listFolders(userId));
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const visible = useMemo(
    () =>
      folders.filter((folder) => folder.name.toLowerCase().includes(search.trim().toLowerCase())),
    [folders, search],
  );

  const refresh = () => {
    setFolders(listFolders(userId));
    onChanged?.();
  };

  const submitCreate = () => {
    const name = newName.trim();
    if (!name) return;
    if (folders.some((folder) => folder.name.toLowerCase() === name.toLowerCase())) {
      toast.error("Já existe uma pasta com esse nome.");
      return;
    }
    const folder = createFolder(userId, name);
    setNewName("");
    setCreating(false);
    refresh();
    onSelect(folder.id);
    toast.success(`Pasta “${folder.name}” criada.`);
  };

  const submitRename = (folderId: string) => {
    const name = renameValue.trim();
    if (!name) return;
    renameFolder(userId, folderId, name);
    setRenamingId(null);
    refresh();
    toast.success("Pasta renomeada.");
  };

  const remove = (folder: NoteFolder) => {
    if (
      !window.confirm(
        `Excluir a pasta “${folder.name}”? As notas continuam existindo, só saem da pasta.`,
      )
    )
      return;
    deleteFolder(userId, folder.id);
    if (selectedId === folder.id) onSelect(null);
    refresh();
    toast.success("Pasta excluída.");
  };

  return (
    <div className="flex max-h-[min(70dvh,32rem)] w-[min(320px,calc(100vw-2rem))] flex-col rounded-3xl border border-[#E5E7EB] bg-white p-3 shadow-[0_16px_40px_rgb(17_24_39/0.16)]">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
          size={16}
        />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar pastas..."
          aria-label="Buscar pastas"
          className="h-11 w-full min-w-0 rounded-full border border-[#E5E7EB] bg-[#F3F4F8] pl-9 pr-3 text-base outline-none placeholder:text-[#9CA3AF] focus:border-[#A855F7] sm:text-sm"
        />
      </div>

      <div className="mt-2 max-h-64 min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {allowAll && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="flex min-h-11 w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-[#F3F4F8]"
          >
            <span aria-hidden="true">🗂️</span>
            <span className="min-w-0 flex-1 truncate">Todas as pastas</span>
            {selectedId === null && <Check size={16} className="text-[#7C3AED]" />}
          </button>
        )}
        {visible.map((folder) =>
          renamingId === folder.id ? (
            <form
              key={folder.id}
              className="flex items-center gap-2 px-2 py-1.5"
              onSubmit={(event) => {
                event.preventDefault();
                submitRename(folder.id);
              }}
            >
              <input
                autoFocus
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
                maxLength={60}
                aria-label="Novo nome da pasta"
                className="h-11 min-w-0 flex-1 rounded-full border border-[#A855F7] px-3 text-base outline-none sm:text-sm"
              />
              <button
                type="submit"
                className="h-11 shrink-0 rounded-full bg-[#7C3AED] px-4 text-sm font-semibold text-white"
              >
                Salvar
              </button>
            </form>
          ) : (
            <div
              key={folder.id}
              className="group flex items-center gap-1 rounded-2xl pr-1 transition hover:bg-[#F3F4F8]"
            >
              <button
                type="button"
                onClick={() => onSelect(folder.id)}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-3 py-2.5 text-left text-sm font-medium"
              >
                <span aria-hidden="true">📁</span>
                <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                <span className="shrink-0 text-xs text-[#9CA3AF]">{counts[folder.id] ?? 0}</span>
                {selectedId === folder.id && (
                  <Check size={16} className="shrink-0 text-[#7C3AED]" />
                )}
              </button>
              <button
                type="button"
                aria-label={`Renomear pasta ${folder.name}`}
                onClick={() => {
                  setRenamingId(folder.id);
                  setRenameValue(folder.name);
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#9CA3AF] transition hover:bg-white hover:text-[#7C3AED]"
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                aria-label={`Excluir pasta ${folder.name}`}
                onClick={() => remove(folder)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#9CA3AF] transition hover:bg-white hover:text-[#DC2626]"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ),
        )}
        {visible.length === 0 && (
          <p className="px-3 py-4 text-center text-sm text-[#6B7280]">
            {folders.length === 0 ? "Nenhuma pasta ainda." : "Nenhuma pasta com esse nome."}
          </p>
        )}
      </div>

      {creating ? (
        <form
          className="mt-2 flex items-center gap-2 border-t border-[#E5E7EB] pt-3"
          onSubmit={(event) => {
            event.preventDefault();
            submitCreate();
          }}
        >
          <input
            autoFocus
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Nome da pasta"
            maxLength={60}
            aria-label="Nome da nova pasta"
            className="h-11 min-w-0 flex-1 rounded-full border border-[#A855F7] px-3 text-base outline-none sm:text-sm"
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="h-11 shrink-0 rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-4 text-sm font-semibold text-white disabled:opacity-40"
          >
            Criar
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="mt-2 flex min-h-11 w-full items-center gap-2 rounded-2xl border-t border-[#E5E7EB] px-3 py-3 text-left text-sm font-semibold text-[#7C3AED] transition hover:bg-[#F5F3FF]"
        >
          <FolderPlus size={17} /> Criar nova pasta
        </button>
      )}
    </div>
  );
}
