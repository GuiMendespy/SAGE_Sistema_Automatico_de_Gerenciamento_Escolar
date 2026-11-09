export const TURNOS = [
  { valor: "manha", rotulo: "Manhã" },
  { valor: "tarde", rotulo: "Tarde" },
  { valor: "noite", rotulo: "Noite" },
];

export const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export type Horario = {
  id: number;
  turno: "manha" | "tarde" | "noite";
  inicio: string;
  fim: string;
  duracao_minutos: number;
  intervalo: boolean;
};

export const rotuloTurno = (t: string) => TURNOS.find((x) => x.valor === t)?.rotulo ?? t;
