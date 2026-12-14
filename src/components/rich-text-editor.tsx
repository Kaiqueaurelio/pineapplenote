import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Redo2,
  Strikethrough,
  Table2,
  Underline,
  Undo2,
} from "lucide-react";
import { useEffect, useRef } from "react";

import { sanitizeRichHtml } from "@/lib/rich-text";

/** Classes de tipografia do conteúdo rico (editor e leitura da nota). */
export const richTextClassName =
  "text-[15px] leading-7 text-[#374151] outline-none " +
  "[&_h1]:mb-2 [&_h1]:mt-4 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-[#111827] " +
  "[&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#111827] " +
  "[&_h3]:mb-1 [&_h3]:mt-3 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-[#5E548E] " +
  "[&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 " +
  "[&_ul.checklist]:list-none [&_ul.checklist]:pl-1 [&_li]:my-1 " +
  "[&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-[#D8D3E6] [&_blockquote]:pl-4 [&_blockquote]:italic " +
  "[&_code]:rounded [&_code]:bg-[#F6F5F1] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[13px] " +
  "[&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-2xl [&_pre]:bg-[#F6F5F1] [&_pre]:p-4 [&_pre]:text-[13px] " +
  "[&_a]:font-medium [&_a]:text-[#5E548E] [&_a]:underline " +
  "[&_hr]:my-4 [&_hr]:border-[#E5E7EB] " +
  "[&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_table]:text-sm " +
  "[&_td]:border [&_td]:border-[#E5E7EB] [&_td]:px-3 [&_td]:py-2 " +
  "[&_th]:border [&_th]:border-[#E5E7EB] [&_th]:bg-[#F6F5F1] [&_th]:px-3 [&_th]:py-2 [&_th]:text-left " +
  "[&_input[type=checkbox]]:mr-2 [&_input[type=checkbox]]:h-4 [&_input[type=checkbox]]:w-4 [&_input[type=checkbox]]:accent-[#5E548E]";

function exec(command: string, value?: string) {
  document.execCommand("styleWithCSS", false, "true");
  document.execCommand(command, false, value);
}

function ToolButton({
  label,
  onAction,
  children,
}: {
  label: string;
  onAction: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      // preventDefault mantém a seleção do editor ao clicar na toolbar
      onMouseDown={(event) => event.preventDefault()}
      onClick={onAction}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#374151] transition hover:bg-[#ECEAF2] hover:text-[#5E548E] active:scale-95"
    >
      {children}
    </button>
  );
}

const STYLES = [
  { label: "Texto normal", block: "P" },
  { label: "Título grande", block: "H1" },
  { label: "Título", block: "H2" },
  { label: "Subtítulo", block: "H3" },
  { label: "Citação", block: "BLOCKQUOTE" },
  { label: "Código", block: "PRE" },
];

/**
 * Editor rich-text próprio (contentEditable, sem dependência pesada).
 * Toolbar: estilos, B/I/U/S, link, destaque/cor, listas/checklist,
 * alinhamento, tabela/divisor, desfazer/refazer. Colar entra como
 * texto puro para não trazer HTML estranho de fora.
 */
export function RichTextEditor({
  initialHtml,
  onChange,
  ariaLabel = "Resumo da nota",
}: {
  initialHtml: string;
  onChange: (html: string) => void;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const seeded = useRef(false);

  useEffect(() => {
    if (seeded.current || !ref.current) return;
    seeded.current = true;
    ref.current.innerHTML = sanitizeRichHtml(initialHtml) || "<p></p>";
  }, [initialHtml]);

  const emit = () => {
    if (ref.current) onChange(sanitizeRichHtml(ref.current.innerHTML));
  };

  const run = (command: string, value?: string) => {
    ref.current?.focus();
    exec(command, value);
    emit();
  };

  const insertHtml = (html: string) => {
    ref.current?.focus();
    exec("insertHTML", html);
    emit();
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white focus-within:border-[#6B6395]">
      <div
        className="flex flex-wrap items-center gap-0.5 border-b border-[#E5E7EB] bg-[#F9FAFB] px-2 py-1.5"
        role="toolbar"
        aria-label="Formatação do resumo"
      >
        <select
          aria-label="Estilo do parágrafo"
          defaultValue="P"
          onMouseDown={(event) => event.stopPropagation()}
          onChange={(event) => run("formatBlock", event.target.value)}
          className="h-10 shrink-0 rounded-xl border border-[#E5E7EB] bg-white px-2 text-sm font-medium outline-none focus:border-[#6B6395]"
        >
          {STYLES.map((style) => (
            <option key={style.block} value={style.block}>
              {style.label}
            </option>
          ))}
        </select>
        <ToolButton label="Negrito (Ctrl+B)" onAction={() => run("bold")}>
          <Bold size={17} />
        </ToolButton>
        <ToolButton label="Itálico (Ctrl+I)" onAction={() => run("italic")}>
          <Italic size={17} />
        </ToolButton>
        <ToolButton label="Sublinhado (Ctrl+U)" onAction={() => run("underline")}>
          <Underline size={17} />
        </ToolButton>
        <ToolButton label="Tachado" onAction={() => run("strikeThrough")}>
          <Strikethrough size={17} />
        </ToolButton>
        <ToolButton
          label="Inserir link"
          onAction={() => {
            const url = window.prompt("Endereço do link (https://…)");
            if (url && /^https?:\/\//i.test(url.trim())) run("createLink", url.trim());
          }}
        >
          <Link2 size={17} />
        </ToolButton>
        <label
          title="Destacar texto"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#374151] transition hover:bg-[#ECEAF2] hover:text-[#5E548E]"
        >
          <Highlighter size={17} />
          <input
            type="color"
            aria-label="Cor do destaque"
            defaultValue="#FDE68A"
            className="sr-only"
            onChange={(event) => run("hiliteColor", event.target.value)}
          />
        </label>
        <label
          title="Cor do texto"
          className="flex h-10 w-10 shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl text-sm font-bold text-[#374151] transition hover:bg-[#ECEAF2] hover:text-[#5E548E]"
        >
          A
          <span className="h-1 w-4 rounded bg-[#5E548E]" aria-hidden="true" />
          <input
            type="color"
            aria-label="Cor do texto"
            defaultValue="#5E548E"
            className="sr-only"
            onChange={(event) => run("foreColor", event.target.value)}
          />
        </label>
        <ToolButton label="Lista com marcadores" onAction={() => run("insertUnorderedList")}>
          <List size={17} />
        </ToolButton>
        <ToolButton label="Lista numerada" onAction={() => run("insertOrderedList")}>
          <ListOrdered size={17} />
        </ToolButton>
        <ToolButton
          label="Lista de tarefas"
          onAction={() =>
            insertHtml(
              '<ul class="checklist"><li><input type="checkbox"> Nova tarefa</li></ul><p></p>',
            )
          }
        >
          <ListChecks size={17} />
        </ToolButton>
        <ToolButton label="Alinhar à esquerda" onAction={() => run("justifyLeft")}>
          <AlignLeft size={17} />
        </ToolButton>
        <ToolButton label="Centralizar" onAction={() => run("justifyCenter")}>
          <AlignCenter size={17} />
        </ToolButton>
        <ToolButton label="Alinhar à direita" onAction={() => run("justifyRight")}>
          <AlignRight size={17} />
        </ToolButton>
        <ToolButton label="Justificar" onAction={() => run("justifyFull")}>
          <AlignJustify size={17} />
        </ToolButton>
        <ToolButton
          label="Inserir tabela 3×3"
          onAction={() =>
            insertHtml(
              "<table><thead><tr><th>Coluna 1</th><th>Coluna 2</th><th>Coluna 3</th></tr></thead>" +
                "<tbody><tr><td></td><td></td><td></td></tr><tr><td></td><td></td><td></td></tr></tbody></table><p></p>",
            )
          }
        >
          <Table2 size={17} />
        </ToolButton>
        <ToolButton label="Inserir divisor" onAction={() => insertHtml("<hr><p></p>")}>
          <Minus size={17} />
        </ToolButton>
        <span className="mx-1 h-6 w-px shrink-0 bg-[#E5E7EB]" aria-hidden="true" />
        <ToolButton label="Desfazer (Ctrl+Z)" onAction={() => run("undo")}>
          <Undo2 size={17} />
        </ToolButton>
        <ToolButton label="Refazer (Ctrl+Y)" onAction={() => run("redo")}>
          <Redo2 size={17} />
        </ToolButton>
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel}
        data-placeholder="Escreva o resumo da sua nota…"
        onInput={emit}
        onPaste={(event) => {
          event.preventDefault();
          const text = event.clipboardData.getData("text/plain");
          exec("insertText", text);
          emit();
        }}
        onClick={(event) => {
          // Marca/desmarca tarefas da checklist dentro do editor.
          const target = event.target as HTMLElement;
          if (target.tagName === "INPUT" && (target as HTMLInputElement).type === "checkbox") {
            const input = target as HTMLInputElement;
            if (input.checked) input.setAttribute("checked", "");
            else input.removeAttribute("checked");
            emit();
          }
        }}
        className={`min-h-56 px-4 py-3 empty:before:text-[#9CA3AF] empty:before:content-[attr(data-placeholder)] sm:min-h-64 ${richTextClassName}`}
      />
    </div>
  );
}
