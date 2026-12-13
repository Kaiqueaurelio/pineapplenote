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
  h1{font-size:26px;margin:0 0 4px} h2{font-size:18px;color:#7C3AED;margin:28px 0 8px}
  h3{font-size:15px;color:#7C3AED;margin:18px 0 4px} p{white-space:pre-line;margin:6px 0}
  .meta{color:#6B7280;font-size:13px} .topic{background:#F3F4F8;border-radius:14px;padding:14px 16px;margin:10px 0}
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
