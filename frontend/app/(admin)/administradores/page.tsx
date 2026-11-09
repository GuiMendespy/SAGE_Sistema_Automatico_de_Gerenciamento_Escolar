"use client";

import { useCallback, useEffect, useState } from "react";
import { api, textoErro } from "@/lib/api";
import { formatarDataHora } from "@/lib/grade";
import { useSessao } from "@/lib/sessao";

type Admin = { id: number; nome: string; email: string; papel: "principal" | "comum"; eu: boolean; desde: string };
type Convite = { id: number; link: string; criado_em: string; expira_em: string };

export default function Administradores() {
  const { escola, recarregar: recarregarSessao } = useSessao();
  const souPrincipal = escola.papel === "principal";
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [convites, setConvites] = useState<Convite[]>([]);
  const [copiado, setCopiado] = useState<number | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    setAdmins(await api<Admin[]>("/administradores"));
    setConvites(souPrincipal ? await api<Convite[]>("/convites") : []);
  }, [souPrincipal]);

  useEffect(() => {
    carregar().catch((e) => setErro(textoErro(e)));
  }, [carregar]);

  async function rodar(fn: () => Promise<unknown>) {
    setErro("");
    try {
      await fn();
      await carregar();
    } catch (e) {
      setErro(textoErro(e));
    }
  }

  async function copiar(c: Convite) {
    await navigator.clipboard?.writeText(c.link);
    setCopiado(c.id);
  }

  function transferir(a: Admin) {
    if (
      !confirm(
        `Transferir a propriedade da escola para ${a.nome}?\n\n` +
          "Você continuará como administrador comum e não poderá mais convidar nem remover administradores.",
      )
    )
      return;
    // Não usa rodar(): depois da transferência a lista de convites não é mais permitida. Ao recarregar a
    // sessão, o papel muda e o efeito recarrega a página com as permissões novas.
    setErro("");
    api(`/administradores/${a.id}/transferir`, { method: "POST" })
      .then(recarregarSessao)
      .catch((e) => setErro(textoErro(e)));
  }

  return (
    <>
      <h1>Administradores</h1>
      <p className="sub">
        Administradores criam e editam grades, cadastros, restrições e locais.{" "}
        {souPrincipal
          ? "Como administrador principal, você também convida, remove e pode transferir a propriedade."
          : "Só o administrador principal pode convidar ou remover administradores."}
      </p>
      {erro && <p className="erro-linha">{erro}</p>}

      <table className="tabela">
        <thead>
          <tr>
            <th>Nome</th>
            <th>E-mail</th>
            <th>Papel</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {admins.map((a) => (
            <tr key={a.id}>
              <td>
                {a.nome} {a.eu && <small className="sub">(você)</small>}
              </td>
              <td>{a.email}</td>
              <td>
                <span className={`selo ${a.papel === "principal" ? "publicada" : "rascunho"}`}>
                  {a.papel === "principal" ? "Principal" : "Comum"}
                </span>
              </td>
              <td className="acoes">
                {souPrincipal && !a.eu && (
                  <>
                    <button className="btn peq" onClick={() => transferir(a)}>
                      Tornar principal
                    </button>
                    <button
                      className="btn perigo peq"
                      onClick={() =>
                        confirm(`Remover ${a.nome}? A pessoa perde o acesso à escola.`) &&
                        rodar(() => api(`/administradores/${a.id}`, { method: "DELETE" }))
                      }
                    >
                      Remover
                    </button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {souPrincipal && (
        <div className="painel-bloco" style={{ marginTop: 24 }}>
          <h3 style={{ marginTop: 0 }}>Convidar administrador</h3>
          <p className="sub">
            Gere um link e envie por WhatsApp, e-mail etc. O link vale para uma pessoa e expira em 7 dias; quem aceitar cria
            o próprio login e senha.
          </p>
          <button className="btn prim" onClick={() => rodar(() => api("/convites", { method: "POST" }))}>
            Gerar link de convite
          </button>
          {convites.length > 0 && (
            <table className="tabela" style={{ marginTop: 16 }}>
              <thead>
                <tr>
                  <th>Link</th>
                  <th>Expira em</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {convites.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <input type="text" readOnly value={c.link} onFocus={(e) => e.target.select()} />
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{formatarDataHora(c.expira_em)}</td>
                    <td className="acoes">
                      <button className="btn prim peq" onClick={() => copiar(c)}>
                        {copiado === c.id ? "Copiado!" : "Copiar"}
                      </button>
                      <button
                        className="btn perigo peq"
                        onClick={() => rodar(() => api(`/convites/${c.id}`, { method: "DELETE" }))}
                      >
                        Cancelar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
