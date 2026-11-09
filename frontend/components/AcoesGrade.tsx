"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { api, ApiError, textoErro } from "@/lib/api";
import { formatarDataHora, Grade, paraInputLocal } from "@/lib/grade";
import type { Conflito } from "@/lib/montagem";

/** Situação da publicação: publicada em…, agendada para…, travada… */
export function SituacaoPublicacao({ grade }: { grade: Grade }) {
  if (grade.estado === "publicada" && grade.publicada_em)
    return <span>Publicada em {formatarDataHora(grade.publicada_em)}</span>;
  if (grade.publicacao_travada_em)
    return (
      <span className="erro-linha">
        ⚠ Publicação automática travada por restrições quebradas. Confirme publicando manualmente.
      </span>
    );
  if (grade.data_publicacao) return <span>Publicação automática em {formatarDataHora(grade.data_publicacao)}</span>;
  return <span style={{ color: "var(--muted)" }}>—</span>;
}

type Props = {
  grade: Grade;
  publicada?: Grade;
  aoMudar: () => Promise<unknown> | void;
  compacto?: boolean;
};

/** Botões do ciclo de vida: publicar, agendar, copiar. */
export function AcoesGrade({ grade, publicada, aoMudar, compacto }: Props) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [agendando, setAgendando] = useState(false);
  const peq = compacto ? " peq" : "";

  async function rodar(fn: () => Promise<unknown>) {
    setErro("");
    try {
      await fn();
      await aoMudar();
    } catch (e) {
      setErro(textoErro(e));
    }
  }

  function publicar() {
    const anterior =
      publicada && publicada.id !== grade.id ? `\n\nA grade publicada atual (${publicada.nome}) irá para Arquivadas.` : "";
    if (!confirm(`Publicar a grade ${grade.nome} agora?${anterior}`)) return;
    rodar(async () => {
      try {
        await api(`/grades/${grade.id}/publicar`, { method: "POST", body: {} });
      } catch (e) {
        if (e instanceof ApiError && e.erros.codigo === "restricoes_quebradas") {
          const conflitos = e.erros.conflitos as unknown as Conflito[];
          const lista = conflitos.slice(0, 8).map((c) => `• ${c.mensagem}`).join("\n");
          const mais = conflitos.length > 8 ? `\n… e mais ${conflitos.length - 8}` : "";
          if (!confirm(`A grade tem ${conflitos.length} restrição(ões) quebrada(s):\n\n${lista}${mais}\n\nPublicar mesmo assim?`))
            return;
          await api(`/grades/${grade.id}/publicar`, { method: "POST", body: { forcar: true } });
        } else throw e;
      }
    });
  }

  function copiar() {
    const nome = prompt("Nome da nova grade (rascunho):", `${grade.nome} (cópia)`);
    if (!nome) return;
    rodar(async () => {
      const nova = await api<Grade>(`/grades/${grade.id}/copiar`, { method: "POST", body: { nome } });
      router.push(`/grades/${nova.id}`);
    });
  }

  function agendar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const valor = new FormData(e.currentTarget).get("data") as string;
    rodar(async () => {
      await api(`/grades/${grade.id}/agendar`, { method: "POST", body: { data_publicacao: valor || null } });
      setAgendando(false);
    });
  }

  return (
    <>
      {grade.estado === "rascunho" && (
        <>
          <button className={`btn prim${peq}`} onClick={publicar}>
            Publicar agora
          </button>
          <button className={`btn${peq}`} onClick={() => setAgendando(true)}>
            {grade.data_publicacao ? "Reagendar" : "Agendar"}
          </button>
        </>
      )}
      <button className={`btn${peq}`} onClick={copiar}>
        Copiar
      </button>
      {erro && <div className="erro-linha">{erro}</div>}

      {agendando && (
        <div className="modal-fundo" onClick={() => setAgendando(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={agendar}>
            <h3>Publicação automática de {grade.nome}</h3>
            <p className="sub">
              Horário de Brasília. Se na data a grade tiver restrições quebradas, ela não é publicada: os administradores
              recebem um e-mail e precisam confirmar.
            </p>
            <div className="linha-form">
              <label>
                Publicar em
                <input
                  type="datetime-local"
                  name="data"
                  required
                  defaultValue={grade.data_publicacao ? paraInputLocal(grade.data_publicacao) : ""}
                />
              </label>
            </div>
            {erro && <p className="erro-linha">{erro}</p>}
            <div className="modal-acoes">
              {grade.data_publicacao && (
                <button
                  type="button"
                  className="btn perigo"
                  onClick={() =>
                    rodar(async () => {
                      await api(`/grades/${grade.id}/agendar`, { method: "POST", body: { data_publicacao: null } });
                      setAgendando(false);
                    })
                  }
                >
                  Remover agendamento
                </button>
              )}
              <span style={{ flex: 1 }} />
              <button type="button" className="btn" onClick={() => setAgendando(false)}>
                Cancelar
              </button>
              <button className="btn prim">Agendar</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
