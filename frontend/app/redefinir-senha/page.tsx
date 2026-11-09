"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { api, ApiError, ErrosApi, mensagem } from "@/lib/api";

function Formulario() {
  const busca = useSearchParams();
  const [erros, setErros] = useState<ErrosApi>({});
  const [pronto, setPronto] = useState(false);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (form.get("senha") !== form.get("confirmacao")) {
      setErros({ confirmacao: "As senhas não conferem." });
      return;
    }
    setErros({});
    try {
      await api("/auth/senha/redefinir", {
        method: "POST",
        body: { uid: busca.get("uid"), token: busca.get("token"), senha: form.get("senha") },
      });
      setPronto(true);
    } catch (err) {
      setErros(err instanceof ApiError ? err.erros : { detail: "Não foi possível conectar ao servidor." });
    }
  }

  return (
    <main className="centro">
      <form className="cartao" method="post" onSubmit={enviar}>
        <h1>Nova senha</h1>
        {pronto ? (
          <>
            <p className="sub">Senha alterada.</p>
            <Link className="botao" href="/entrar">
              Entrar
            </Link>
          </>
        ) : (
          <>
            {mensagem(erros, "detail") && (
              <p className="erro-geral">
                {mensagem(erros, "detail")} <Link href="/esqueci-senha">Pedir novo link</Link>
              </p>
            )}
            <div className="campo">
              <label htmlFor="senha">Nova senha</label>
              <input id="senha" name="senha" type="password" autoComplete="new-password" required />
              {mensagem(erros, "senha") && <div className="erro">{mensagem(erros, "senha")}</div>}
            </div>
            <div className="campo">
              <label htmlFor="confirmacao">Repita a nova senha</label>
              <input id="confirmacao" name="confirmacao" type="password" autoComplete="new-password" required />
              {mensagem(erros, "confirmacao") && <div className="erro">{mensagem(erros, "confirmacao")}</div>}
            </div>
            <button className="botao">Salvar nova senha</button>
          </>
        )}
      </form>
    </main>
  );
}

export default function RedefinirSenha() {
  return (
    <Suspense fallback={<main className="centro">Carregando…</main>}>
      <Formulario />
    </Suspense>
  );
}
