// Denúncia de nota (Report/DMCA): grava na tabela note_reports
// (migration 20261213220000). Enquanto a migration não é aplicada no
// Supabase, guarda neste aparelho e avisa honestamente quem denunciou.

import { supabase } from "@/integrations/supabase/client";

export const REPORT_REASONS = [
  "Direitos autorais (DMCA)",
  "Conteúdo ofensivo ou inadequado",
  "Dados pessoais de terceiros",
  "Informação falsa ou enganosa",
  "Outro motivo",
] as const;

export type NoteReport = {
  id: string;
  material_id: string;
  material_title: string;
  reporter_id: string;
  reason: string;
  details: string;
  status: string;
  created_at: string;
};

type UntypedDb = {
  from: (table: string) => {
    insert: (values: Record<string, unknown>) => Promise<{ error: { message?: string } | null }>;
    select: (cols: string) => {
      order: (
        col: string,
        opts: { ascending: boolean },
      ) => {
        limit: (n: number) => Promise<{ data: NoteReport[] | null; error: unknown }>;
      };
    };
    update: (values: Record<string, unknown>) => {
      eq: (col: string, value: string) => Promise<{ error: unknown }>;
    };
    delete: () => { eq: (col: string, value: string) => Promise<{ error: unknown }> };
  };
};

const db = () => supabase as unknown as UntypedDb;
const LOCAL_KEY = "pineapple-note-reports-pending";

function saveLocal(report: NoteReport) {
  try {
    const current = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]") as NoteReport[];
    current.push(report);
    localStorage.setItem(LOCAL_KEY, JSON.stringify(current.slice(-50)));
  } catch {
    // sem armazenamento local: nada a fazer além do aviso na tela
  }
}

/** "server" = denúncia registrada; "local" = só neste aparelho por ora. */
export async function submitNoteReport(input: {
  materialId: string;
  materialTitle: string;
  reporterId: string;
  reason: string;
  details: string;
}): Promise<"server" | "local"> {
  const payload = {
    material_id: input.materialId,
    material_title: input.materialTitle.slice(0, 200),
    reporter_id: input.reporterId,
    reason: input.reason,
    details: input.details.slice(0, 2000),
  };
  try {
    const { error } = await db().from("note_reports").insert(payload);
    if (!error) return "server";
  } catch {
    // tabela ainda não existe
  }
  saveLocal({
    id: `local-${Date.now()}`,
    ...payload,
    status: "pendente-local",
    created_at: new Date().toISOString(),
  });
  return "local";
}

/** Lista para o admin. Retorna null se a tabela ainda não existe. */
export async function listNoteReports(): Promise<NoteReport[] | null> {
  try {
    const { data, error } = await db()
      .from("note_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) return null;
    return data ?? [];
  } catch {
    return null;
  }
}

export async function setNoteReportStatus(id: string, status: string): Promise<boolean> {
  const { error } = await db().from("note_reports").update({ status }).eq("id", id);
  return !error;
}

export async function deleteNoteReport(id: string): Promise<boolean> {
  const { error } = await db().from("note_reports").delete().eq("id", id);
  return !error;
}
