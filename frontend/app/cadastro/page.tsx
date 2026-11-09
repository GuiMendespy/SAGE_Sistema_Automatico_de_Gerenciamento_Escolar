"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { api, ApiError, ErrosApi, mensagem, Sessao } from "@/lib/api";

export default function Cadastro() {
  const router = useRouter();
  const [erros, setErros] = useState<ErrosApi>({});
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setEnviando(true);
    setErros({});
    try {
      await api<Sessao>("/auth/cadastro", {
        method: "POST",
        body: {
          nome_escola: form.get("nome_escola"),
          nome: form.get("nome"),
          email: form.get("email"),
          senha: form.get("senha"),
        },
      });
      router.push("/painel");
    } catch (err) {
      setErros(err instanceof ApiError ? err.erros : { detail: "Não foi possível conectar ao servidor." });
      setEnviando(false);
    }
  }

  const campo = (nome: string, rotulo: string, tipo = "text", autoComplete?: string) => (
    <div className="campo">
      <label htmlFor={nome}>{rotulo}</label>
      <input id={nome} name={nome} type={tipo} autoComplete={autoComplete} required />
      {mensagem(erros, nome) && <div className="erro">{mensagem(erros, nome)}</div>}
    </div>
  );

  return (
    <main className="centro">
      <form className="cartao" method="post" onSubmit={enviar}>
        <h1>Cadastrar escola</h1>
        <p className="sub">Você será o administrador principal da escola.</p>
        {mensagem(erros, "detail") && <p className="erro-geral">{mensagem(erros, "detail")}</p>}
        {campo("nome_escola", "Nome da escola", "text", "organization")}
        {campo("nome", "Seu nome", "text", "name")}
        {campo("email", "E-mail", "email", "email")}
        {campo("senha", "Senha", "password", "new-password")}
        <button className="botao" type="submit" disabled={enviando}>
          {enviando ? "Cadastrando…" : "Cadastrar"}
        </button>
        <p className="rodape">
          Já tem conta? <Link href="/entrar">Entrar</Link>
        </p>
      </form>
    </main>
  );
}
