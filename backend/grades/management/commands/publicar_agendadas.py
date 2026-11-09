"""Publica as grades cuja data de publicação chegou (rodado a cada minuto pelo serviço `agendador`)."""

from django.core.management.base import BaseCommand

from grades.ciclo import publicar_agendadas


class Command(BaseCommand):
    help = "Publica grades agendadas; as que têm restrições quebradas ficam aguardando confirmação (e-mail)."

    def handle(self, *args, **opts):
        r = publicar_agendadas()
        if r["publicadas"] or r["travadas"]:
            self.stdout.write(f"publicadas: {r['publicadas']} | travadas: {r['travadas']}")
