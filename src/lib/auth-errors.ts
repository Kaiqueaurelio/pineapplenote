type AuthErrorLike =
  | { message?: string | undefined; code?: string | undefined; status?: number | undefined }
  | null
  | undefined;

/** Traduz erros do Supabase Auth para mensagens claras em português. */
export function friendlyAuthError(error: AuthErrorLike, fallback: string): string {
  const message = (error?.message ?? "").toLowerCase();
  const code = (error?.code ?? "").toLowerCase();

  if (
    code === "invalid_credentials" ||
    message.includes("invalid login credentials") ||
    message.includes("incorrect email or password")
  ) {
    return "E-mail ou senha incorretos. Confira se não há espaços extras e tente de novo. Se a conta foi criada agora, confirme o e-mail antes de entrar.";
  }
  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return "Seu e-mail ainda não foi confirmado. Abra o link de confirmação enviado para sua caixa de entrada (confira também o spam).";
  }
  if (
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit" ||
    error?.status === 429 ||
    message.includes("rate limit") ||
    message.includes("too many requests")
  ) {
    return "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.";
  }
  if (code === "user_already_exists" || message.includes("already registered")) {
    return "Este e-mail já tem conta. Tente entrar ou use “Esqueci minha senha”.";
  }
  if (code === "weak_password" || message.includes("password should be")) {
    return "Senha fraca demais. Use pelo menos 8 caracteres, misturando letras e números.";
  }
  if (message.includes("failed to fetch") || message.includes("network")) {
    return "Sem conexão com o servidor agora. Confira sua internet e tente novamente.";
  }
  if (code === "otp_expired" || message.includes("expired")) {
    return "Este link expirou. Peça um novo em “Esqueci minha senha”.";
  }
  return fallback;
}

/** Normaliza o e-mail digitado (teclados de celular adicionam espaços e maiúsculas). */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}
