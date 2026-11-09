"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatarDataHora, Grade } from "@/lib/grade";
import { useSessao } from "@/lib/sessao";

export default function Painel() {
  const { escola } = useSessao();
  const [grades, setGrades] = useState<Grade[] | null>(null);
  useEffect(() => {
    api<Grade[]>("/grades").then(setGrades).catch(() => {});
  }, []);
  const [copiado, setCopiado] = useState(false);
  const [linkPublico, setLinkPublico] = useState(`/escola/${escola.slug}`);
  useEffect(() => setLinkPublico(`${window.location.origin}/escola/${escola.slug}`), [escola.slug]);
  const publicada = grades?.find((g) => g.estado === "publicada");
  const agendadas = (grades ?? []).filter((g) => g.estado === "rascunho" && g.data_publicacao);

  return (
    <>
      <h1>{escola.nome}</h1>
      <p className="sub">
        Você é {escola.papel === "principal" ? "o administrador principal" : "administrador"} desta escola.
      </p>

      <div className="painel-bloco">
        {grades === null ? (
          "Carregando…"
        ) : publicada ? (
          <>
            Grade publicada: <Link href={`/grades/${publicada.id}`}>{publicada.nome}</Link>
            {publicada.publicada_em && ` (desde ${formatarDataHora(publicada.publicada_em)})`}
          </>
        ) : (
          "Nenhuma grade publicada ainda."
        )}
        {agendadas.map((g) => (
          <div key={g.id}>
            {g.publicacao_travada_em ? "⚠ Publicação travada: " : "Publicação agendada: "}
            <Link href={`/grades/${g.id}`}>{g.nome}</Link>
            {!g.publicacao_travada_em && g.data_publicacao && ` em ${formatarDataHora(g.data_publicacao)}`}
          </div>
        ))}
      </div>

      <div className="painel-bloco">
        <h3 style={{ marginTop: 0 }}>Como montar uma grade</h3>
        <ol>
          <li>
            Cadastre os <Link href="/horarios">horários</Link> de aula e intervalos de cada turno e os{" "}
            <Link href="/locais">locais</Link> (salas, laboratórios…).
          </li>
          <li>
            Crie uma <Link href="/grades">grade</Link> (ex.: 2027.1).
          </li>
          <li>Dentro da grade, cadastre turmas, professores e disciplinas.</li>
          <li>Defina quantas aulas de cada disciplina cada turma tem por semana.</li>
        </ol>
      </div>

      <div className="painel-bloco">
        <strong>Link público</strong> (professores, alunos e responsáveis consultam sem login):{" "}
        <a href={`/escola/${escola.slug}`} target="_blank" rel="noreferrer">
          {linkPublico}
        </a>{" "}
        <button className="btn peq" onClick={() => navigator.clipboard?.writeText(linkPublico).then(() => setCopiado(true))}>
          {copiado ? "Copiado!" : "Copiar link"}
        </button>
      </div>
    </>
  );
}
