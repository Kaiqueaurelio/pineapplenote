// Formatação em português no fuso de São Paulo, independente do fuso do
// servidor (SSR em UTC fazia a saudação e a data virem erradas à noite).
export const APP_TIME_ZONE = "America/Sao_Paulo";

export function hourInSaoPaulo(date = new Date()): number {
  const hour = new Intl.DateTimeFormat("pt-BR", {
    timeZone: APP_TIME_ZONE,
    hour: "numeric",
    hourCycle: "h23",
  }).format(date);
  return Number(hour) % 24;
}

export function greetingInSaoPaulo(date = new Date()): string {
  const hour = hourInSaoPaulo(date);
  return hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
}

export function formatDateBR(value: string | Date): string {
  return new Date(value).toLocaleDateString("pt-BR", { timeZone: APP_TIME_ZONE });
}

export function formatDateTimeBR(value: string | Date): string {
  return new Date(value).toLocaleString("pt-BR", { timeZone: APP_TIME_ZONE });
}

export function formatMonthBR(value: string | Date): string {
  return new Date(value)
    .toLocaleDateString("pt-BR", { month: "short", timeZone: APP_TIME_ZONE })
    .replace(".", "");
}

/** "1 acerto" / "2 acertos" — concordância de número. */
export function acertosLabel(count: number): string {
  return `${count} ${count === 1 ? "acerto" : "acertos"}`;
}
