export type Sessao = {
  usuario: { id: number; nome: string; email: string };
  escolas: { id: number; nome: string; slug: string; papel: "principal" | "comum" }[];
};

/** Erros de validação do DRF: { campo: ["mensagem"] } ou { detail: "mensagem" }. */
export type ErrosApi = Record<string, string[] | string>;

export class ApiError extends Error {
  constructor(public status: number, public erros: ErrosApi) {
    super(`Erro ${status}`);
  }
}

function lerCookie(nome: string): string | undefined {
  return document.cookie
    .split("; ")
    .find((c) => c.startsWith(nome + "="))
    ?.split("=")[1];
}

async function garantirCsrf(): Promise<string> {
  let token = lerCookie("csrftoken");
  if (!token) {
    await fetch("/api/auth/csrf", { credentials: "same-origin" });
    token = lerCookie("csrftoken");
  }
  return token ?? "";
}

export async function api<T>(
  caminho: string,
  opcoes: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<T> {
  const method = opcoes.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json", ...opcoes.headers };
  if (method !== "GET") {
    headers["Content-Type"] = "application/json";
    headers["X-CSRFToken"] = await garantirCsrf();
  }
  const resp = await fetch(`/api${caminho}`, {
    method,
    headers,
    credentials: "same-origin",
    body: opcoes.body === undefined ? undefined : JSON.stringify(opcoes.body),
  });
  if (resp.status === 204) return undefined as T;
  const dados = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new ApiError(resp.status, dados);
  return dados as T;
}

export function mensagem(erros: ErrosApi, campo: string): string | undefined {
  const v = erros[campo];
  if (!v) return undefined;
  return Array.isArray(v) ? v.join(" ") : v;
}

/** Junta todas as mensagens de erro de uma resposta em um texto só. */
export function textoErro(err: unknown): string {
  if (!(err instanceof ApiError)) return "Não foi possível conectar ao servidor.";
  if (err.status === 403 && !Object.keys(err.erros).length) return "Sem permissão.";
  const partes = Object.values(err.erros).flatMap((v) => (Array.isArray(v) ? v : [String(v)]));
  return partes.join(" ") || `Erro ${err.status}.`;
}
