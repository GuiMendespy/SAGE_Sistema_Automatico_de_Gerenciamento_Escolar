"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, Sessao } from "@/lib/api";

export default function Painel() {
  const router = useRouter();
  const [sessao, setSessao] = useState<Sessao | null>(null);

  useEffect(() => {
    api<Sessao>("/auth/me")
      .then(setSessao)
      .catch(() => router.replace("/entrar"));
  }, [router]);

  async function sair() {
    await api("/auth/logout", { method: "POST" });
    router.replace("/entrar");
  }

  if (!sessao) return <main className="centro">Carregando…</main>;

  const escola = sessao.escolas[0];

  return (
    <>
      <header className="topo">
        <strong>{escola ? escola.nome : "SAGE"}</strong>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span>{sessao.usuario.nome}</span>
          <button className="botao secundario" onClick={sair}>
            Sair
          </button>
        </div>
      </header>
      <main className="conteudo">
        <h1>Painel</h1>
        {escola ? (
          <>
            <p>
              Você é <strong>{escola.papel === "principal" ? "administrador principal" : "administrador"}</strong> da
              escola <strong>{escola.nome}</strong>.
            </p>
            <p>
              Link público (disponível em breve): <code>/escola/{escola.slug}</code>
            </p>
          </>
        ) : (
          <p>Sua conta não está vinculada a nenhuma escola.</p>
        )}
      </main>
    </>
  );
}
