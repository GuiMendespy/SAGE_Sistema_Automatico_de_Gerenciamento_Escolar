"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { api, textoErro } from "@/lib/api";

export default function EsqueciSenha() {
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState("");

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro("");
    try {
      await api("/auth/senha/esqueci", { method: "POST", body: { email: new FormData(e.currentTarget).get("email") } });
      setEnviado(true);
    } catch (err) {
      setErro(textoErro(err));
    }
  }

  return (
    <main className="centro">
      <form className="cartao" method="post" onSubmit={enviar}>
        <h1>Esqueci minha senha</h1>
        {enviado ? (
          <p className="sub">
            Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Confira sua caixa de entrada.
          </p>
        ) : (
          <>
            <p className="sub">Informe seu e-mail para receber um link de redefinição.</p>
            {erro && <p className="erro-geral">{erro}</p>}
            <div className="campo">
              <label htmlFor="email">E-mail</label>
              <input id="email" name="email" type="email" autoComplete="email" required />
            </div>
            <button className="botao">Enviar link</button>
          </>
        )}
        <p className="rodape">
          <Link href="/entrar">Voltar para o login</Link>
        </p>
      </form>
    </main>
  );
}
