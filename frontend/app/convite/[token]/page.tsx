"use client";

import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { api, ApiError, ErrosApi, mensagem, Sessao, textoErro } from "@/lib/api";

export default function AceitarConvite() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [escola, setEscola] = useState<string | null>(null);
  const [invalido, setInvalido] = useState("");
  const [erros, setErros] = useState<ErrosApi>({});
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api<{ escola: string }>(`/convites/aceitar/${token}`)
      .then((r) => setEscola(r.escola))
      .catch((e) => setInvalido(textoErro(e)));
  }, [token]);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setEnviando(true);
    setErros({});
    try {
      await api<Sessao>(`/convites/aceitar/${token}`, {
        method: "POST",
        body: { nome: form.get("nome"), email: form.get("email"), senha: form.get("senha") },
      });
      router.push("/painel");
    } catch (err) {
      setErros(err instanceof ApiError ? err.erros : { detail: "Não foi possível conectar ao servidor." });
      setEnviando(false);
    }
  }

  if (invalido)
    return (
      <main className="centro">
        <div className="cartao">
          <h1>Convite</h1>
          <p className="erro-geral">{invalido}</p>
          <p className="sub">Peça um novo link ao administrador principal da escola.</p>
        </div>
      </main>
    );
  if (!escola) return <main className="centro">Carregando…</main>;

  const campo = (nome: string, rotulo: string, tipo: string, auto: string) => (
    <div className="campo">
      <label htmlFor={nome}>{rotulo}</label>
      <input id={nome} name={nome} type={tipo} autoComplete={auto} required />
      {mensagem(erros, nome) && <div className="erro">{mensagem(erros, nome)}</div>}
    </div>
  );

  return (
    <main className="centro">
      <form className="cartao" method="post" onSubmit={enviar}>
        <h1>Convite</h1>
        <p className="sub">
          Você foi convidado para administrar a grade de aulas de <strong>{escola}</strong>. Crie seu login:
        </p>
        {mensagem(erros, "detail") && <p className="erro-geral">{mensagem(erros, "detail")}</p>}
        {campo("nome", "Seu nome", "text", "name")}
        {campo("email", "E-mail", "email", "email")}
        {campo("senha", "Senha", "password", "new-password")}
        <button className="botao" disabled={enviando}>
          {enviando ? "Criando…" : "Aceitar convite"}
        </button>
      </form>
    </main>
  );
}
