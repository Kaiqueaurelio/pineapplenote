// Exportações reais no navegador: baixar arquivo e imprimir (PDF).

export function downloadTextFile(filename: string, content: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function safeFilename(title: string) {
  return (
    title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "nota"
  );
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Abre uma janela de impressão limpa — o usuário salva como PDF. */
export function printHtml(title: string, bodyHtml: string, extraCss = "") {
  const win = window.open("", "_blank", "noopener,noreferrer,width=900,height=700");
  if (!win) return false;
  win.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#111827;margin:40px;line-height:1.65}
  h1{font-size:26px;margin:0 0 4px} h2{font-size:18px;color:#5E548E;margin:28px 0 8px}
  h3{font-size:15px;color:#5E548E;margin:18px 0 4px} p{white-space:pre-line;margin:6px 0}
  .meta{color:#6B7280;font-size:13px} .topic{background:#F6F5F1;border-radius:14px;padding:14px 16px;margin:10px 0}
  @media print{body{margin:18mm}}
  ${extraCss}
</style></head><body>${bodyHtml}
<script>window.onload=()=>setTimeout(()=>window.print(),250)</script>
</body></html>`);
  win.document.close();
  return true;
}

export type ExportTopic = { title: string; explanation: string };

export function noteMarkdown(
  title: string,
  summary: string,
  topics: ExportTopic[],
  transcript?: string,
) {
  const lines = [`# ${title}`, "", "## Resumo", "", summary.trim()];
  if (topics.length) {
    lines.push("", "## Tópicos");
    for (const topic of topics) lines.push("", `### ${topic.title}`, "", topic.explanation);
  }
  if (transcript?.trim()) lines.push("", "## Transcrição", "", transcript.trim());
  lines.push("", "---", "Exportado do Pineapple Note");
  return lines.join("\n");
}

export function notePrintHtml(
  title: string,
  summary: string,
  topics: ExportTopic[],
  transcript?: string,
) {
  return `<p class="meta">🍍 Pineapple Note</p><h1>${escapeHtml(title)}</h1>
<h2>Resumo</h2><p>${escapeHtml(summary)}</p>
${topics.length ? `<h2>Tópicos</h2>${topics.map((t) => `<div class="topic"><h3>${escapeHtml(t.title)}</h3><p>${escapeHtml(t.explanation)}</p></div>`).join("")}` : ""}
${transcript?.trim() ? `<h2>Transcrição</h2><p>${escapeHtml(transcript)}</p>` : ""}`;
}

export type ExportQuizItem = {
  question: string;
  options: string[];
  answer: string;
  explanation: string;
};
export type ExportFlashcard = { question: string; answer: string };

/** Copia texto com fallback para navegadores sem Clipboard API. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function notePlainText(
  title: string,
  summary: string,
  topics: ExportTopic[],
  transcript?: string,
) {
  const lines = [title, "", "RESUMO", summary.trim()];
  if (topics.length) {
    lines.push("", "TÓPICOS");
    for (const topic of topics) lines.push("", topic.title, topic.explanation);
  }
  if (transcript?.trim()) lines.push("", "TRANSCRIÇÃO", transcript.trim());
  lines.push("", "Exportado do Pineapple Note");
  return lines.join("\n");
}

/** Documento HTML completo e autônomo da nota (para baixar/copiar). */
export function noteHtmlDocument(
  title: string,
  summary: string,
  topics: ExportTopic[],
  transcript?: string,
  summaryHtml?: string | null,
) {
  const body = summaryHtml?.trim()
    ? `<p class="meta">🍍 Pineapple Note</p><h1>${escapeHtml(title)}</h1><h2>Resumo</h2>${summaryHtml}${
        topics.length
          ? `<h2>Tópicos</h2>${topics.map((t) => `<div class="topic"><h3>${escapeHtml(t.title)}</h3><p>${escapeHtml(t.explanation)}</p></div>`).join("")}`
          : ""
      }${transcript?.trim() ? `<h2>Transcrição</h2><p>${escapeHtml(transcript)}</p>` : ""}`
    : notePrintHtml(title, summary, topics, transcript);
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} — Pineapple Note</title>
<style>
  body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#111827;margin:40px auto;max-width:760px;padding:0 20px;line-height:1.65}
  h1{font-size:26px;margin:0 0 4px} h2{font-size:18px;color:#5E548E;margin:28px 0 8px}
  h3{font-size:15px;color:#5E548E;margin:18px 0 4px} p{white-space:pre-line;margin:6px 0}
  .meta{color:#6B7280;font-size:13px} .topic{background:#F6F5F1;border-radius:14px;padding:14px 16px;margin:10px 0}
  table{border-collapse:collapse;margin:10px 0} td,th{border:1px solid #E5E7EB;padding:6px 10px}
  ul.checklist{list-style:none;padding-left:4px}
</style></head><body>${body}</body></html>`;
}

function csvCell(value: string) {
  return `"${value.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
}

export function quizCsv(quiz: ExportQuizItem[]) {
  const rows = [
    ["pergunta", "opcao_a", "opcao_b", "opcao_c", "opcao_d", "resposta_correta", "explicacao"],
    ...quiz.map((item) => [
      item.question,
      item.options[0] ?? "",
      item.options[1] ?? "",
      item.options[2] ?? "",
      item.options[3] ?? "",
      item.answer,
      item.explanation,
    ]),
  ];
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n");
}

export function flashcardsCsv(cards: ExportFlashcard[]) {
  const rows = [["frente", "verso"], ...cards.map((card) => [card.question, card.answer])];
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n");
}

export function quizPrintHtml(title: string, quiz: ExportQuizItem[]) {
  return `<p class="meta">🍍 Pineapple Note · Quiz</p><h1>${escapeHtml(title)}</h1>${quiz
    .map(
      (item, index) =>
        `<div class="topic"><h3>${index + 1}. ${escapeHtml(item.question)}</h3>${item.options
          .map(
            (option, optionIndex) =>
              `<p>${"ABCD"[optionIndex] ?? optionIndex + 1}) ${escapeHtml(option)}</p>`,
          )
          .join("")}<p><strong>Resposta:</strong> ${escapeHtml(item.answer)}</p>${
          item.explanation ? `<p>${escapeHtml(item.explanation)}</p>` : ""
        }</div>`,
    )
    .join("")}`;
}

export function flashcardsPrintHtml(title: string, cards: ExportFlashcard[]) {
  return `<p class="meta">🍍 Pineapple Note · Flashcards</p><h1>${escapeHtml(title)}</h1>${cards
    .map(
      (card, index) =>
        `<div class="topic"><h3>${index + 1}. ${escapeHtml(card.question)}</h3><p>${escapeHtml(card.answer)}</p></div>`,
    )
    .join("")}`;
}
