import { supabase } from "@/integrations/supabase/client";

/** Utilidades compartilhadas dos modos de estudo (quiz, jogos, chat por voz). */

export const STUDY_TIPS = [
  "Dica: explicar o conteúdo em voz alta (técnica Feynman) fixa mais do que reler.",
  "Dica: revise os flashcards embaralhados para não decorar só a ordem.",
  "Dica: no quiz, use as teclas A–D para responder e Enter para continuar.",
  "Dica: sessões curtas e frequentes vencem uma maratona única de estudo.",
  "Dica: errar uma questão e ler a explicação ensina mais do que acertar no chute.",
  "Dica: no Blurt, escreva tudo que lembrar antes de olhar o material.",
];

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STOPWORDS = new Set([
  "para",
  "como",
  "que",
  "uma",
  "uns",
  "umas",
  "dos",
  "das",
  "com",
  "sem",
  "por",
  "pelo",
  "pela",
  "mais",
  "muito",
  "sobre",
  "entre",
  "quando",
  "onde",
  "isso",
  "esse",
  "essa",
  "este",
  "esta",
  "sao",
  "foi",
  "ser",
  "tem",
  "tambem",
  "ainda",
  "apenas",
  "cada",
]);

export function keyTerms(text: string): string[] {
  return [
    ...new Set(
      normalizeText(text)
        .split(" ")
        .filter((t) => t.length > 3 && !STOPWORDS.has(t)),
    ),
  ];
}

/** Cobertura local honesta: fração dos termos-chave esperados presentes na resposta. */
export function localCoverage(expected: string, answer: string): number {
  const terms = keyTerms(expected);
  if (!terms.length) return normalizeText(answer) === normalizeText(expected) ? 1 : 0;
  const haystack = ` ${normalizeText(answer)} `;
  const hits = terms.filter((term) => haystack.includes(term)).length;
  return hits / terms.length;
}

type RecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function speechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition);
}

/** Reconhecimento de voz do navegador (Web Speech). Retorna função para parar, ou null se sem suporte. */
export function listenOnce(
  onText: (text: string) => void,
  onError: () => void,
  onEnd?: () => void,
): (() => void) | null {
  const w = window as unknown as Record<string, unknown>;
  const Recognition = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as
    (new () => RecognitionLike) | undefined;
  if (!Recognition) return null;
  const recognition = new Recognition();
  recognition.lang = "pt-BR";
  recognition.interimResults = false;
  recognition.continuous = false;
  recognition.onresult = (event) => {
    const transcript = event.results[0]?.[0]?.transcript?.trim();
    if (transcript) onText(transcript);
  };
  recognition.onerror = onError;
  recognition.onend = () => onEnd?.();
  try {
    recognition.start();
  } catch {
    onError();
    return null;
  }
  return () => {
    try {
      recognition.stop();
    } catch {
      /* já parado */
    }
  };
}

export function speakText(
  text: string,
  options?: { lang?: string; rate?: number; pitch?: number; onEnd?: () => void },
) {
  if (!("speechSynthesis" in window)) {
    options?.onEnd?.();
    return false;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = options?.lang ?? "pt-BR";
  utterance.rate = options?.rate ?? 1;
  utterance.pitch = options?.pitch ?? 1;
  if (options?.onEnd) {
    utterance.onend = options.onEnd;
    utterance.onerror = options.onEnd;
  }
  window.speechSynthesis.speak(utterance);
  return true;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export type GradeResult = { correct: boolean; feedback: string; source: "ia" | "local" };

/**
 * Corrige resposta curta usando a ação "chat" existente da função ai-tools
 * (NVIDIA). Se a IA falhar, cai para cobertura local de termos — rotulada
 * como correção local, nunca fingindo ser IA.
 */
export async function gradeShortAnswer(
  materialId: string,
  question: string,
  expected: string,
  answer: string,
): Promise<GradeResult> {
  try {
    const { data, error } = await supabase.functions.invoke("ai-tools", {
      body: {
        action: "chat",
        materialId,
        question:
          `Você é o corretor do Pineapple Note. Avalie a resposta do estudante para a pergunta abaixo, ` +
          `comparando com a resposta esperada e com o material. Responda em português, começando ` +
          `EXATAMENTE com "CORRETO" ou "INCORRETO", seguido de uma explicação curta de até 2 frases.\n\n` +
          `PERGUNTA: ${question}\nRESPOSTA ESPERADA: ${expected}\nRESPOSTA DO ESTUDANTE: ${answer}`,
      },
    });
    const text = String(data?.answer ?? "").trim();
    if (!error && !data?.error && /^(CORRETO|INCORRETO)\b/i.test(text)) {
      return {
        correct: /^CORRETO\b/i.test(text),
        feedback: text.replace(/^(CORRETO|INCORRETO)[\s:.-]*/i, "").trim() || text,
        source: "ia",
      };
    }
    throw new Error("resposta de correção inválida");
  } catch {
    const coverage = localCoverage(expected, answer);
    const correct = coverage >= 0.5;
    return {
      correct,
      feedback: correct
        ? `Correção local (IA indisponível): sua resposta cobre ${Math.round(coverage * 100)}% dos termos-chave da resposta esperada: ${expected}`
        : `Correção local (IA indisponível): sua resposta cobre só ${Math.round(coverage * 100)}% dos termos-chave. Resposta esperada: ${expected}`,
      source: "local",
    };
  }
}

export type RecallResult = {
  score: number;
  feedback: string;
  source: "ia" | "local";
  missed: string[];
};

/** Pontua uma recordação livre (Blurt/Feynman) via IA, com fallback local honesto. */
export async function scoreRecall(
  materialId: string,
  task: string,
  concepts: string[],
  text: string,
): Promise<RecallResult> {
  const missedLocal = concepts.filter((concept) => localCoverage(concept, text) < 0.34);
  try {
    const { data, error } = await supabase.functions.invoke("ai-tools", {
      body: {
        action: "chat",
        materialId,
        question:
          `${task}\n\nConceitos do material: ${concepts.join("; ")}\n\nTexto do estudante:\n${text}\n\n` +
          `Responda em português começando EXATAMENTE com "NOTA: X" (X de 0 a 100), depois um ` +
          `feedback curto: o que acertou, o que faltou e uma pergunta para aprofundar.`,
      },
    });
    const answer = String(data?.answer ?? "").trim();
    const match = answer.match(/NOTA:\s*(\d{1,3})/i);
    if (!error && !data?.error && match) {
      return {
        score: Math.min(100, Math.max(0, Number(match[1]))),
        feedback: answer.replace(/NOTA:\s*\d{1,3}[\s:.-]*/i, "").trim() || answer,
        source: "ia",
        missed: missedLocal,
      };
    }
    throw new Error("nota inválida");
  } catch {
    const covered = concepts.length - missedLocal.length;
    const score = concepts.length ? Math.round((covered / concepts.length) * 100) : 0;
    return {
      score,
      feedback:
        `Pontuação local (IA indisponível): você mencionou ${covered} de ${concepts.length} conceitos. ` +
        (missedLocal.length
          ? `Faltaram: ${missedLocal.join("; ")}.`
          : "Cobriu todos os conceitos!"),
      source: "local",
      missed: missedLocal,
    };
  }
}
