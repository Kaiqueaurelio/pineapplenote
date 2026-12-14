// Rich-text do resumo: HTML simples gerado pelo editor próprio
// (contentEditable), sanitizado antes de renderizar/persistir.
// Persistência: coluna material_outputs.summary_html (migration
// 20261213220000) quando aplicada; enquanto isso, cópia local por
// usuário+nota e o texto puro continua na coluna summary.

import { supabase } from "@/integrations/supabase/client";

const ALLOWED_TAGS = new Set([
  "P",
  "BR",
  "B",
  "STRONG",
  "I",
  "EM",
  "U",
  "S",
  "STRIKE",
  "DEL",
  "H1",
  "H2",
  "H3",
  "BLOCKQUOTE",
  "CODE",
  "PRE",
  "UL",
  "OL",
  "LI",
  "A",
  "SPAN",
  "DIV",
  "HR",
  "TABLE",
  "THEAD",
  "TBODY",
  "TR",
  "TH",
  "TD",
  "INPUT",
  "MARK",
]);

const ALLOWED_STYLE_PROPS = new Set([
  "color",
  "background-color",
  "text-align",
  "font-weight",
  "font-style",
  "text-decoration",
  "text-decoration-line",
]);

function cleanStyle(style: string): string {
  return style
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => {
      const [prop, ...rest] = part.split(":");
      const value = rest.join(":").trim();
      return (
        ALLOWED_STYLE_PROPS.has(prop.trim().toLowerCase()) &&
        !/url\s*\(|expression|javascript:/i.test(value)
      );
    })
    .join("; ");
}

/** Remove tags/atributos perigosos mantendo a formatação do editor. */
export function sanitizeRichHtml(html: string): string {
  if (typeof document === "undefined") return "";
  const template = document.createElement("template");
  template.innerHTML = html;
  const walk = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (!ALLOWED_TAGS.has(el.tagName)) {
          // Desembrulha a tag mantendo o conteúdo de texto/filhos.
          walk(el);
          el.replaceWith(...Array.from(el.childNodes));
          continue;
        }
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (name === "style") {
            const cleaned = cleanStyle(attr.value);
            if (cleaned) el.setAttribute("style", cleaned);
            else el.removeAttribute("style");
          } else if (el.tagName === "A" && name === "href") {
            if (!/^(https?:|mailto:)/i.test(attr.value.trim())) el.removeAttribute("href");
            else {
              el.setAttribute("target", "_blank");
              el.setAttribute("rel", "noopener noreferrer");
            }
          } else if (el.tagName === "INPUT" && (name === "type" || name === "checked")) {
            if (name === "type" && attr.value !== "checkbox") el.remove();
          } else if (
            name === "align" &&
            ["left", "center", "right", "justify"].includes(attr.value)
          ) {
            // alinhamento legado do execCommand
          } else if (name === "class" && el.tagName === "UL" && attr.value.includes("checklist")) {
            el.setAttribute("class", "checklist");
          } else {
            el.removeAttribute(attr.name);
          }
        }
        if (el.tagName === "INPUT") el.setAttribute("disabled", "");
        walk(el);
      } else if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
      }
    }
  };
  walk(template.content);
  return template.innerHTML;
}

export function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Texto puro (resumo antigo) -> HTML de parágrafos. */
export function plainToRichHtml(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "<p></p>";
  return trimmed
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtmlText(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** HTML do editor -> texto puro para a coluna summary e exportações. */
export function richHtmlToPlain(html: string): string {
  if (typeof document === "undefined") return html.replace(/<[^>]+>/g, " ").trim();
  const template = document.createElement("template");
  template.innerHTML = sanitizeRichHtml(html);
  template.content.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
  template.content
    .querySelectorAll("p,h1,h2,h3,li,tr,blockquote,pre,hr")
    .forEach((el) => el.append("\n"));
  return (template.content.textContent ?? "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const localKey = (userId: string, materialId: string) =>
  `pineapple-rich-summary-${userId}-${materialId}`;

export function localRichSummary(userId: string, materialId: string): string | null {
  try {
    return localStorage.getItem(localKey(userId, materialId));
  } catch {
    return null;
  }
}

function saveLocalRichSummary(userId: string, materialId: string, html: string) {
  try {
    localStorage.setItem(localKey(userId, materialId), html);
  } catch {
    // armazenamento cheio/indisponível: o texto puro segue salvo no servidor
  }
}

type UntypedDb = {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (
        col: string,
        value: string,
      ) => {
        eq: (
          col: string,
          value: string,
        ) => {
          maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: unknown }>;
        };
      };
    };
    update: (values: Record<string, unknown>) => {
      eq: (
        col: string,
        value: string,
      ) => {
        eq: (col: string, value: string) => Promise<{ error: unknown }>;
      };
    };
  };
};

const db = () => supabase as unknown as UntypedDb;

/** HTML rico salvo no servidor (se a migration já foi aplicada) ou local. */
export async function loadRichSummary(userId: string, materialId: string): Promise<string | null> {
  try {
    const { data, error } = await db()
      .from("material_outputs")
      .select("summary_html")
      .eq("material_id", materialId)
      .eq("user_id", userId)
      .maybeSingle();
    const html = data?.["summary_html"];
    if (!error && typeof html === "string" && html.trim()) return sanitizeRichHtml(html);
  } catch {
    // coluna ainda não existe: usa a cópia local
  }
  const local = localRichSummary(userId, materialId);
  return local ? sanitizeRichHtml(local) : null;
}

/**
 * Salva resumo puro + HTML rico. Se a coluna summary_html ainda não
 * existir no banco, salva só o texto puro e guarda o HTML neste aparelho.
 * Retorna "server" | "local" | null (falhou de vez).
 */
export async function saveRichSummary(
  userId: string,
  materialId: string,
  plain: string,
  html: string,
  transcript: string,
): Promise<"server" | "local" | null> {
  const clean = sanitizeRichHtml(html);
  saveLocalRichSummary(userId, materialId, clean);
  const withHtml = await db()
    .from("material_outputs")
    .update({ summary: plain, summary_html: clean, transcript })
    .eq("material_id", materialId)
    .eq("user_id", userId);
  if (!withHtml.error) return "server";
  const plainOnly = await db()
    .from("material_outputs")
    .update({ summary: plain, transcript })
    .eq("material_id", materialId)
    .eq("user_id", userId);
  return plainOnly.error ? null : "local";
}
