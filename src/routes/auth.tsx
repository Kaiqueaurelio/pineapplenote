import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  CheckCircle2,
  CircleHelp,
  Eye,
  EyeOff,
  GraduationCap,
  Layers,
  Loader2,
  Mail,
  MessageCircle,
  Mic2,
  NotebookPen,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { friendlyAuthError, normalizeEmail } from "@/lib/auth-errors";
import {
  DEFAULT_INSTITUTIONAL_DOMAINS,
  formatAcceptedDomains,
  isInstitutionalEmail,
} from "@/lib/institutional-email";

const ADMIN_EMAIL = "decoanalytics@outlook.com.br";

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido.").max(255),
  password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres.").max(72),
});

const signupSchema = credentialsSchema.extend({
  name: z.string().trim().min(2, "Informe seu nome.").max(80),
  institution: z.string().trim().max(120),
  course: z.string().trim().max(120),
});

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ mode: z.enum(["login", "signup", "reset"]).optional() }).catch({}),
  head: () => ({
    meta: [
      { title: "Entrar ou criar conta — Pineapple Note" },
      { name: "description", content: "Entre ou crie sua conta no Pineapple Note." },
      { property: "og:title", content: "Acesse o Pineapple Note" },
      { property: "og:description", content: "Sua aula. Organizada pela IA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const searchParams = Route.useSearch();
  const [mode, setMode] = useState<"login" | "signup" | "recover">(
    searchParams.mode === "signup" ? "signup" : "login",
  );
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [acceptedDomains, setAcceptedDomains] = useState<string[]>([
    ...DEFAULT_INSTITUTIONAL_DOMAINS,
  ]);
  // Provedores sociais/SSO: só mostramos os que o servidor realmente aceita,
  // para nunca exibir botão morto. Apple/Microsoft/SAML aparecem sozinhos
  // assim que forem ativados no painel de autenticação.
  const [providers, setProviders] = useState({
    google: true,
    apple: false,
    azure: false,
    saml: false,
  });
  const [ssoDomain, setSsoDomain] = useState("");
  const [showSso, setShowSso] = useState(false);

  useEffect(() => {
    const url = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
    const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;
    if (!url || !key) return;
    fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setProviders({
          google: Boolean(data.external?.google),
          apple: Boolean(data.external?.apple),
          azure: Boolean(data.external?.azure),
          saml: Boolean(data.saml_enabled),
        });
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (searchParams.mode === "reset") {
      navigate({ to: "/reset-password", replace: true });
    }
  }, [navigate, searchParams.mode]);

  useEffect(() => {
    void supabase
      .from("signup_email_domains")
      .select("domain")
      .then(({ data }) => {
        const domains = (data ?? []).map((item) => item.domain).filter(Boolean);
        if (domains.length) setAcceptedDomains(domains);
      });
  }, []);

  useEffect(() => {
    if (searchParams.mode === "login" || searchParams.mode === "signup") setMode(searchParams.mode);
  }, [searchParams.mode]);

  useEffect(() => {
    // Recovery links sometimes land here when the Supabase Site URL points to
    // /auth (redirect allowlist). Forward to /reset-password preserving the
    // tokens instead of sending the user to the dashboard/login.
    const query = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const isRecovery =
      hash.get("type") === "recovery" ||
      query.get("type") === "recovery" ||
      Boolean(query.get("token_hash")) ||
      Boolean(query.get("code") && query.get("type") !== "signup");
    if (isRecovery && window.location.pathname !== "/reset-password") {
      window.location.replace(`/reset-password${window.location.search}${window.location.hash}`);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email_confirmed_at) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  async function resendConfirmation(email: string) {
    const parsed = z.string().trim().toLowerCase().email().safeParse(email);
    if (!parsed.success) {
      setError("Informe um e-mail válido para reenviar a confirmação.");
      return;
    }
    setPending(true);
    setError("");
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: parsed.data,
      options: { emailRedirectTo: `${window.location.origin}/auth` },
    });
    setPending(false);
    if (resendError)
      return setError("Não foi possível reenviar agora. Aguarde um pouco e tente novamente.");
    setMessage("Novo link de confirmação enviado. Confira também a pasta de spam.");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (mode === "recover") {
      await sendRecovery();
      return;
    }
    const form = new FormData(event.currentTarget);
    const raw = {
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
      name: String(form.get("name") ?? ""),
      institution: String(form.get("institution") ?? ""),
      course: String(form.get("course") ?? ""),
    };
    const result =
      mode === "signup" ? signupSchema.safeParse(raw) : credentialsSchema.safeParse(raw);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Revise os dados informados.");
      return;
    }

    if (
      mode === "signup" &&
      raw.email.trim().toLowerCase() !== ADMIN_EMAIL &&
      !isInstitutionalEmail(raw.email, acceptedDomains)
    ) {
      setError(`Use um e-mail institucional aceito: ${formatAcceptedDomains(acceptedDomains)}.`);
      return;
    }

    setPending(true);
    if (mode === "signup") {
      const signupData = signupSchema.parse(raw);
      const { data, error: signupError } = await supabase.auth.signUp({
        email: signupData.email,
        password: signupData.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth`,
          data: {
            full_name: signupData.name,
            institution: signupData.institution,
            course: signupData.course,
          },
        },
      });
      setPending(false);
      if (signupError)
        return setError(friendlyAuthError(signupError, "Não foi possível criar a conta agora."));
      if (!data.user?.email_confirmed_at) {
        setMessage(
          "Conta criada. Enviamos um link de confirmação para seu e-mail. Confirme o endereço antes de entrar.",
        );
        return;
      }
      navigate({ to: "/dashboard", replace: true });
      return;
    }

    const loginData = credentialsSchema.parse(raw);
    const { data, error: loginError } = await supabase.auth.signInWithPassword(loginData);
    setPending(false);
    if (loginError) {
      return setError(friendlyAuthError(loginError, "Não foi possível entrar agora."));
    }
    if (!data.user.email_confirmed_at) {
      await supabase.auth.signOut();
      setError("Seu e-mail ainda não foi confirmado.");
      setMessage("Confirme o link enviado para seu e-mail antes de acessar a central de estudos.");
      return;
    }
    navigate({ to: "/dashboard", replace: true });
  }

  async function signInWithProvider(provider: "google" | "apple" | "azure", label: string) {
    setPending(true);
    setError("");
    // OAuth direto pelo Supabase: a rota do Lovable não existe no deploy da Vercel.
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth`,
        ...(provider === "google" ? { queryParams: { prompt: "select_account" } } : {}),
        ...(provider === "azure" ? { scopes: "email" } : {}),
      },
    });
    if (oauthError) {
      setError(
        friendlyAuthError(
          oauthError,
          `Não foi possível entrar com ${label} agora. Use seu e-mail e senha.`,
        ),
      );
      setPending(false);
    }
  }

  async function signInWithSso() {
    const domain = ssoDomain.trim().toLowerCase().replace(/^@/, "");
    if (!domain.includes(".")) {
      setError(
        "Informe o domínio da sua instituição (ex.: faculdade.edu.br) para entrar com SAML SSO.",
      );
      return;
    }
    setPending(true);
    setError("");
    const { data, error: ssoError } = await supabase.auth.signInWithSSO({
      domain,
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (ssoError || !data?.url) {
      setError(
        friendlyAuthError(
          ssoError,
          "SSO não configurado para este domínio. Confira o domínio ou entre com e-mail e senha.",
        ),
      );
      setPending(false);
      return;
    }
    window.location.assign(data.url);
  }

  async function sendRecovery() {
    const parsed = z.string().trim().toLowerCase().email().safeParse(email);
    if (!parsed.success) return setError("Informe seu e-mail para receber o link de recuperação.");
    setPending(true);
    setError("");
    const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(parsed.data, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setPending(false);
    if (recoveryError)
      return setError(friendlyAuthError(recoveryError, "Não foi possível enviar o link agora."));
    setMessage(
      "Se este e-mail estiver cadastrado, você receberá um link para criar uma nova senha.",
    );
  }

  return (
    <main className="min-h-[100dvh] bg-background lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(440px,0.95fr)]">
      <section className="relative hidden overflow-hidden border-r border-[#E5E7EB] bg-[#F3F4F8] p-12 text-[#111827] lg:flex lg:flex-col lg:justify-between">
        <Link
          to="/"
          className="relative flex w-fit items-center gap-3"
          aria-label="Voltar para a página inicial"
        >
          <img
            src="/pineapple-note-app-icon.png"
            alt=""
            className="h-11 w-11 rounded-full object-cover"
          />
          <span className="text-lg font-bold tracking-[-0.03em]">Pineapple Note</span>
        </Link>
        <div className="relative max-w-xl">
          <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-[linear-gradient(135deg,#A855F7,#7C3AED,#4F46E5)] text-white">
            <GraduationCap size={28} />
          </div>
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Sua aula.
            <br />
            <span className="coco-title">Organizada pela IA.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-[#6B7280]">
            Transforme aulas, áudios, vídeos e documentos em materiais prontos para estudar.
          </p>
          <div className="mt-7 flex flex-wrap gap-2">
            {[
              { icon: Mic2, label: "Transcrição", tone: "pastel-pink" },
              { icon: NotebookPen, label: "Resumo", tone: "pastel-yellow" },
              { icon: Layers, label: "Flashcards", tone: "pastel-mint" },
              { icon: CircleHelp, label: "Quiz", tone: "pastel-blue" },
              { icon: MessageCircle, label: "Chat com a nota", tone: "pastel-lavender" },
            ].map(({ icon: Icon, label, tone }) => (
              <span
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white py-1.5 pl-1.5 pr-4 text-sm font-medium text-[#374151]"
              >
                <span className={`pastel-circle h-7 w-7 ${tone}`}>
                  <Icon size={14} />
                </span>
                {label}
              </span>
            ))}
          </div>
        </div>
        <p className="relative text-sm text-[#6B7280]">
          Estude com clareza. Revise com constância.
        </p>
      </section>

      <section className="flex min-h-[100dvh] items-center justify-center bg-[#F3F4F8] px-4 py-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-10">
        <div className="w-full max-w-md px-0.5">
          <Link
            to="/"
            className="mx-auto mb-8 flex w-fit items-center gap-2.5 lg:hidden"
            aria-label="Voltar para a página inicial"
          >
            <img
              src="/pineapple-note-app-icon.png"
              alt=""
              className="h-10 w-10 rounded-full object-cover"
            />
            <span className="text-base font-bold tracking-[-0.03em]">Pineapple Note</span>
          </Link>
          <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-card sm:p-8">
            <div
              className="mb-8 grid grid-cols-2 rounded-full bg-[#F3F4F8] p-1"
              aria-label="Escolher acesso ou cadastro"
            >
              <Button
                type="button"
                variant={mode === "login" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => {
                  setMode("login");
                  setShowPassword(false);
                  setError("");
                  setMessage("");
                  void navigate({ to: "/auth", search: { mode: "login" }, replace: true });
                }}
              >
                Entrar
              </Button>
              <Button
                type="button"
                variant={mode === "signup" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => {
                  setMode("signup");
                  setShowPassword(false);
                  setError("");
                  setMessage("");
                  void navigate({ to: "/auth", search: { mode: "signup" }, replace: true });
                }}
              >
                Criar conta
              </Button>
            </div>

            <h2 className="text-3xl font-bold tracking-tight">
              {mode === "login"
                ? "Que bom ter você de volta"
                : mode === "recover"
                  ? "Recuperar senha"
                  : "Comece a estudar melhor"}
            </h2>
            <p className="mt-2 text-muted-foreground">
              {mode === "login"
                ? "Entre para continuar de onde parou."
                : mode === "recover"
                  ? "Informe seu e-mail e enviamos um link para criar uma nova senha."
                  : "Crie sua conta e confirme seu e-mail para começar."}
            </p>

            {message && (
              <div className="mt-6 flex gap-3 rounded-2xl border border-[#DDD6FE] bg-[#EDE9FE] p-4 text-sm text-[#7C3AED]">
                <CheckCircle2 className="shrink-0" size={20} />
                <span>{message}</span>
              </div>
            )}
            {error && (
              <p
                role="alert"
                className="mt-6 rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
              >
                {error}
              </p>
            )}

            <form key={mode} onSubmit={submit} noValidate className="mt-7 space-y-4">
              {mode === "signup" && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="name">Nome completo</Label>
                    <Input
                      id="name"
                      name="name"
                      autoComplete="name"
                      maxLength={80}
                      required
                      className="h-12 text-base"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="institution">Instituição</Label>
                      <Input
                        id="institution"
                        name="institution"
                        maxLength={120}
                        placeholder="Sua faculdade"
                        className="h-12 text-base"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="course">Curso</Label>
                      <Input
                        id="course"
                        name="course"
                        maxLength={120}
                        placeholder="Seu curso"
                        className="h-12 text-base"
                      />
                    </div>
                  </div>
                </>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 text-muted-foreground" size={18} />
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={255}
                    required
                    className="h-12 pl-11"
                    placeholder="voce@instituicao.edu.br"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    onBlur={(event) => setEmail(normalizeEmail(event.target.value))}
                  />
                </div>
                {mode === "signup" && (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Aceitamos e-mails institucionais:{" "}
                    <strong>{formatAcceptedDomains(acceptedDomains)}</strong>. Outras instituições
                    podem ser incluídas pelo administrador.
                  </p>
                )}
              </div>
              {mode !== "recover" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Senha</Label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("recover");
                          setError("");
                          setMessage("");
                        }}
                        className="min-h-10 text-xs font-semibold text-[#7C3AED] hover:underline"
                      >
                        Esqueci minha senha
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      minLength={8}
                      maxLength={72}
                      required
                      className="h-12 pr-12"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-1 top-1 h-10 w-10"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </Button>
                  </div>
                </div>
              )}
              <Button type="submit" className="h-12 w-full text-[15px]" disabled={pending}>
                {pending && <Loader2 className="animate-spin" size={17} />}
                {mode === "login"
                  ? "Entrar"
                  : mode === "recover"
                    ? "Enviar link de recuperação"
                    : "Criar conta"}
              </Button>
              {mode === "recover" && (
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full text-sm"
                  onClick={() => {
                    setMode("login");
                    setError("");
                    setMessage("");
                  }}
                >
                  Voltar para entrar
                </Button>
              )}
            </form>

            {mode === "login" && (
              <Button
                type="button"
                variant="ghost"
                className="mt-3 w-full text-sm"
                disabled={pending}
                onClick={() => resendConfirmation(email)}
              >
                Reenviar confirmação de e-mail
              </Button>
            )}

            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              ou continue com
              <span className="h-px flex-1 bg-border" />
            </div>
            <div className="grid gap-2">
              {providers.google && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-12 w-full text-[15px]"
                  disabled={pending}
                  onClick={() => signInWithProvider("google", "o Google")}
                >
                  <span className="coco-title text-base font-extrabold">G</span> Continuar com
                  Google
                </Button>
              )}
              {providers.apple && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-12 w-full text-[15px]"
                  disabled={pending}
                  onClick={() => signInWithProvider("apple", "a Apple")}
                >
                  Continuar com Apple
                </Button>
              )}
              {providers.azure && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-12 w-full text-[15px]"
                  disabled={pending}
                  onClick={() => signInWithProvider("azure", "a Microsoft")}
                >
                  Continuar com Microsoft
                </Button>
              )}
              {providers.saml && !showSso && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-12 w-full text-[15px]"
                  disabled={pending}
                  onClick={() => setShowSso(true)}
                >
                  Entrar com SAML SSO da instituição
                </Button>
              )}
              {providers.saml && showSso && (
                <div className="space-y-2 rounded-2xl border border-border p-3">
                  <Label htmlFor="sso-domain">Domínio da instituição</Label>
                  <Input
                    id="sso-domain"
                    type="text"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="faculdade.edu.br"
                    value={ssoDomain}
                    onChange={(event) => setSsoDomain(event.target.value)}
                    className="h-12"
                  />
                  <Button
                    type="button"
                    className="min-h-12 w-full"
                    disabled={pending}
                    onClick={signInWithSso}
                  >
                    Continuar com SAML SSO
                  </Button>
                </div>
              )}
            </div>
            <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
              Ao continuar, você concorda com os{" "}
              <Link to="/termos" className="font-semibold underline">
                Termos de Uso
              </Link>{" "}
              e a{" "}
              <Link to="/privacidade" className="font-semibold underline">
                Política de Privacidade
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
