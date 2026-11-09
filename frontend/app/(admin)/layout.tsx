"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, Sessao } from "@/lib/api";
import { SessaoProvider } from "@/lib/sessao";

const MENU = [
  { href: "/painel", rotulo: "Painel" },
  { href: "/grades", rotulo: "Grades" },
  { href: "/locais", rotulo: "Locais" },
  { href: "/horarios", rotulo: "Horários" },
  { href: "/administradores", rotulo: "Administradores" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const caminho = usePathname();
  const [sessao, setSessao] = useState<Sessao | null>(null);

  const recarregar = useCallback(async () => {
    try {
      setSessao(await api<Sessao>("/auth/me"));
    } catch {
      router.replace("/entrar");
    }
  }, [router]);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  async function sair() {
    await api("/auth/logout", { method: "POST" });
    router.replace("/entrar");
  }

  if (!sessao) return <main className="centro">Carregando…</main>;
  const escola = sessao.escolas[0];
  if (!escola) return <main className="centro">Sua conta não está vinculada a nenhuma escola.</main>;

  return (
    <SessaoProvider value={{ sessao, escola, recarregar }}>
      <div className="admin">
        <aside className="lateral">
          <div className="marca">SAGE</div>
          <div className="escola">{escola.nome}</div>
          <nav>
            {MENU.map((m) => (
              <Link key={m.href} href={m.href} className={caminho.startsWith(m.href) ? "ativo" : ""}>
                {m.rotulo}
              </Link>
            ))}
          </nav>
          <div className="usuario">
            <div>{sessao.usuario.nome}</div>
            <button onClick={sair}>Sair</button>
          </div>
        </aside>
        <main className="principal">{children}</main>
      </div>
    </SessaoProvider>
  );
}
