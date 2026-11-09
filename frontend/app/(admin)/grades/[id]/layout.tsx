"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Fragment, useCallback, useEffect, useState } from "react";
import { api, textoErro } from "@/lib/api";
import { AcoesGrade, SituacaoPublicacao } from "@/components/AcoesGrade";
import { Grade, GradeProvider, ROTULO_ESTADO } from "@/lib/grade";

const ABAS = [
  { seg: "restricoes", rotulo: "Restrições" },
  { seg: "turmas", rotulo: "Turmas" },
  { seg: "professores", rotulo: "Professores" },
  { seg: "disciplinas", rotulo: "Disciplinas" },
  { seg: "carga", rotulo: "Carga horária" },
  { seg: "montagem", rotulo: "Montagem" },
  { seg: "exportar", rotulo: "Exportar" },
];

export default function GradeLayout({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const caminho = usePathname();
  const [grade, setGrade] = useState<Grade | null>(null);
  const [publicada, setPublicada] = useState<Grade | undefined>();
  const [erro, setErro] = useState("");

  const recarregarGrade = useCallback(async () => {
    try {
      const [g, todas] = await Promise.all([api<Grade>(`/grades/${id}`), api<Grade[]>("/grades")]);
      setGrade(g);
      setPublicada(todas.find((x) => x.estado === "publicada"));
    } catch (e) {
      setErro(textoErro(e));
    }
  }, [id]);

  useEffect(() => {
    recarregarGrade();
  }, [recarregarGrade]);

  if (erro) return <p className="erro-linha">{erro}</p>;
  if (!grade) return <p>Carregando…</p>;

  return (
    <GradeProvider value={{ grade, recarregarGrade, base: `/grades/${grade.id}` }}>
      <p style={{ margin: "0 0 4px" }}>
        <Link href="/grades">← Grades</Link>
      </p>
      <div className="cabecalho-grade">
        <div>
          <h1>
            {grade.nome} <span className={`selo ${grade.estado}`}>{ROTULO_ESTADO[grade.estado]}</span>
          </h1>
          <small>
            <SituacaoPublicacao grade={grade} />
          </small>
        </div>
        <div className="acoes">
          <AcoesGrade key={grade.versao + grade.estado} grade={grade} publicada={publicada} aoMudar={recarregarGrade} />
        </div>
      </div>
      {!grade.editavel && (
        <div className="aviso" style={{ marginTop: 12 }}>
          Esta grade está {ROTULO_ESTADO[grade.estado].toLowerCase()} e não pode ser editada diretamente. Para
          alterá-la, faça uma cópia.
        </div>
      )}
      <nav className="abas" style={{ marginTop: 12 }}>
        {ABAS.map((a) => (
          <Link
            key={a.seg}
            href={`/grades/${grade.id}/${a.seg}`}
            className={caminho.endsWith(`/${a.seg}`) ? "ativo" : ""}
          >
            {a.rotulo}
          </Link>
        ))}
      </nav>
      {/* Recria as abas quando o estado muda (ex.: ao publicar, a grade deixa de ser editável). */}
      <Fragment key={grade.estado}>{children}</Fragment>
    </GradeProvider>
  );
}
