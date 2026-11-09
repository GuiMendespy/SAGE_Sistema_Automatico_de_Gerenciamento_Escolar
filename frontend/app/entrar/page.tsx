"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { api, ApiError, ErrosApi, mensagem, Sessao } from "@/lib/api";

export default function Entrar() {
  const router = useRouter();
  const [erros, setErros] = useState<ErrosApi>({});
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setEnviando(true);
    setErros({});
    try {
      await api<Sessao>("/auth/login", {
        method: "POST",
        body: { email: form.get("email"), senha: form.get("senha") },
      });
      router.push("/painel");
    } catch (err) {
      setErros(err instanceof ApiError ? err.erros : { detail: "Não foi possível conectar ao servidor." });
      setEnviando(false);
    }
  }

  return (
    <main className="centro">
      <form className="cartao" method="post" onSubmit={enviar}>
        <h1>Entrar</h1>
        <p className="sub">Acesso dos administradores da escola.</p>
        {mensagem(erros, "detail") && <p className="erro-geral">{mensagem(erros, "detail")}</p>}
        <div className="campo">
          <label htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
          {mensagem(erros, "email") && <div className="erro">{mensagem(erros, "email")}</div>}
        </div>
        <div className="campo">
          <label htmlFor="senha">Senha</label>
          <input id="senha" name="senha" type="password" autoComplete="current-password" required />
          {mensagem(erros, "senha") && <div className="erro">{mensagem(erros, "senha")}</div>}
        </div>
        <button className="botao" type="submit" disabled={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
        <p className="rodape" style={{ marginTop: 12 }}>
          <Link href="/esqueci-senha">Esqueci minha senha</Link>
        </p>
        <p className="rodape" style={{ marginTop: 4 }}>
          Ainda não tem conta? <Link href="/cadastro">Cadastrar escola</Link>
        </p>
      </form>
    </main>
  );
}
