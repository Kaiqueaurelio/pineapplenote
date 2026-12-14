import { Flag, Loader2, Trash2 } from "lucide-react";
import { formatDateBR, formatDateTimeBR, formatMonthBR } from "@/lib/format";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  deleteNoteReport,
  listNoteReports,
  setNoteReportStatus,
  type NoteReport,
} from "@/lib/note-reports";

const STATUS_LABEL: Record<string, string> = {
  aberta: "Aberta",
  em_analise: "Em análise",
  resolvida: "Resolvida",
};

/** Denúncias de notas (Report/DMCA) dentro da aba Relatórios do admin. */
export function NoteReportsAdmin() {
  const [reports, setReports] = useState<NoteReport[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    void listNoteReports().then((data) => {
      setReports(data);
      setLoading(false);
    });
  }, []);

  async function changeStatus(report: NoteReport, status: string) {
    setBusyId(report.id);
    const ok = await setNoteReportStatus(report.id, status);
    setBusyId(null);
    if (!ok) {
      toast.error("Não foi possível atualizar a denúncia.");
      return;
    }
    setReports((current) =>
      (current ?? []).map((item) => (item.id === report.id ? { ...item, status } : item)),
    );
    toast.success("Denúncia atualizada.");
  }

  async function remove(report: NoteReport) {
    if (!window.confirm(`Excluir a denúncia sobre “${report.material_title}”?`)) return;
    setBusyId(report.id);
    const ok = await deleteNoteReport(report.id);
    setBusyId(null);
    if (!ok) {
      toast.error("Não foi possível excluir a denúncia.");
      return;
    }
    setReports((current) => (current ?? []).filter((item) => item.id !== report.id));
    toast.success("Denúncia excluída.");
  }

  return (
    <article className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
      <div className="flex items-center gap-3">
        <Flag className="text-brand-violet" size={21} />
        <div>
          <p className="text-xs font-black uppercase tracking-[0.14em] text-brand-violet">
            Denúncias
          </p>
          <h3 className="text-xl font-black">Notas denunciadas (Report/DMCA)</h3>
        </div>
      </div>

      {loading ? (
        <p className="mt-5 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="animate-spin" size={16} /> Carregando denúncias…
        </p>
      ) : reports === null ? (
        <p className="mt-5 text-sm text-muted-foreground">
          A tabela de denúncias ainda não foi criada no banco. Aplique a migration{" "}
          <code className="rounded bg-secondary px-1.5 py-0.5 text-xs">
            20261213220000_note_reports_rich_summary_delete_account.sql
          </code>{" "}
          no painel do Supabase para as denúncias chegarem aqui.
        </p>
      ) : reports.length === 0 ? (
        <p className="mt-5 text-sm text-muted-foreground">Nenhuma denúncia recebida.</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {reports.map((report) => (
            <li key={report.id} className="min-w-0 rounded-2xl bg-secondary p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <strong className="block break-words text-sm">
                    {report.material_title || "Nota sem título"}
                  </strong>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTimeBR(report.created_at)} · {report.reason} ·{" "}
                    {STATUS_LABEL[report.status] ?? report.status}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <select
                    aria-label="Status da denúncia"
                    value={report.status}
                    disabled={busyId === report.id}
                    onChange={(event) => void changeStatus(report, event.target.value)}
                    className="h-10 rounded-full border border-border bg-card px-3 text-sm font-medium outline-none"
                  >
                    <option value="aberta">Aberta</option>
                    <option value="em_analise">Em análise</option>
                    <option value="resolvida">Resolvida</option>
                  </select>
                  <button
                    type="button"
                    aria-label="Excluir denúncia"
                    disabled={busyId === report.id}
                    onClick={() => void remove(report)}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              {report.details && (
                <p className="mt-2 break-words text-sm text-muted-foreground">{report.details}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
