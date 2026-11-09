from django.test import TestCase

from .models import Carga, Grade, Horario
from .testutil import cliente, criar_escola


class CadastrosTests(TestCase):
    def setUp(self):
        self.escola, self.usuario = criar_escola("Escola A")
        self.c = cliente(self.usuario)
        self.grade = self.c.post("/api/grades", {"nome": "2027.1"}).json()
        self.base = f"/api/grades/{self.grade['id']}"

    def test_grade_criada_como_rascunho(self):
        self.assertEqual(self.grade["estado"], "rascunho")
        self.assertTrue(self.grade["editavel"])

    def test_crud_locais(self):
        r = self.c.post("/api/locais", {"nome": "Sala 1"})
        self.assertEqual(r.status_code, 201)
        id_ = r.json()["id"]
        self.assertEqual(self.c.patch(f"/api/locais/{id_}", {"nome": "Sala 01"}).json()["nome"], "Sala 01")
        self.assertEqual(self.c.post("/api/locais", {"nome": "Sala 01"}).status_code, 400)  # nome repetido
        self.assertEqual(self.c.delete(f"/api/locais/{id_}").status_code, 204)

    def test_crud_turma_grupos_professor_disciplina(self):
        turma = self.c.post(f"{self.base}/turmas", {"nome": "1º A"}).json()
        g = self.c.post(f"{self.base}/grupos", {"turma": turma["id"], "nome": "Grupo 1"})
        self.assertEqual(g.status_code, 201)
        self.assertEqual(self.c.post(f"{self.base}/professores", {"nome": "João"}).status_code, 201)
        d = self.c.post(f"{self.base}/disciplinas", {"nome": "Matemática", "cor": "#ff0000"})
        self.assertEqual(d.status_code, 201)
        self.assertEqual(self.c.post(f"{self.base}/disciplinas", {"nome": "X", "cor": "vermelho"}).status_code, 400)
        self.assertEqual(self.c.delete(f"{self.base}/turmas/{turma['id']}").status_code, 204)
        self.assertEqual(self.c.get(f"{self.base}/grupos").json(), [])

    def test_carga_upsert_e_remocao(self):
        t = self.c.post(f"{self.base}/turmas", {"nome": "1º A"}).json()["id"]
        d = self.c.post(f"{self.base}/disciplinas", {"nome": "Matemática"}).json()["id"]
        self.assertEqual(self.c.post(f"{self.base}/cargas", {"turma": t, "disciplina": d, "aulas_semana": 4}).status_code, 201)
        self.assertEqual(self.c.post(f"{self.base}/cargas", {"turma": t, "disciplina": d, "aulas_semana": 5}).status_code, 200)
        self.assertEqual(Carga.objects.get().aulas_semana, 5)
        self.assertEqual(self.c.post(f"{self.base}/cargas", {"turma": t, "disciplina": d, "aulas_semana": 0}).status_code, 204)
        self.assertFalse(Carga.objects.exists())

    def test_versao_incrementa_a_cada_alteracao(self):
        self.c.post(f"{self.base}/turmas", {"nome": "1º A"})
        self.assertEqual(Grade.objects.get().versao, self.grade["versao"] + 1)

    def test_horarios_nao_podem_se_sobrepor_no_turno(self):
        ok = self.c.post("/api/horarios", {"turno": "manha", "inicio": "07:00", "duracao_minutos": 50})
        self.assertEqual(ok.status_code, 201)
        self.assertEqual(ok.json()["fim"], "07:50")
        ruim = self.c.post("/api/horarios", {"turno": "manha", "inicio": "07:30", "duracao_minutos": 50})
        self.assertEqual(ruim.status_code, 400)
        outro_turno = self.c.post("/api/horarios", {"turno": "tarde", "inicio": "07:30", "duracao_minutos": 50})
        self.assertEqual(outro_turno.status_code, 201)
        self.assertEqual(Horario.objects.count(), 2)

    def test_grade_nao_rascunho_nao_e_editavel(self):
        Grade.objects.filter(pk=self.grade["id"]).update(estado="arquivada")
        self.assertEqual(self.c.post(f"{self.base}/turmas", {"nome": "1º A"}).status_code, 409)
        self.assertEqual(self.c.get(f"{self.base}/turmas").status_code, 200)

    def test_isolamento_entre_escolas(self):
        self.c.post("/api/locais", {"nome": "Sala 1"})
        turma = self.c.post(f"{self.base}/turmas", {"nome": "1º A"}).json()
        _, outro = criar_escola("Escola B")
        c2 = cliente(outro)
        self.assertEqual(c2.get("/api/locais").json(), [])
        self.assertEqual(c2.get("/api/grades").json(), [])
        self.assertEqual(c2.get(f"{self.base}/turmas").status_code, 404)
        # Não aceita referência a objeto de outra escola/grade
        g2 = c2.post("/api/grades", {"nome": "B"}).json()
        r = c2.post(f"/api/grades/{g2['id']}/grupos", {"turma": turma["id"], "nome": "G1"})
        self.assertEqual(r.status_code, 400)

    def test_sem_login_nao_acessa(self):
        from rest_framework.test import APIClient

        self.assertEqual(APIClient().get("/api/locais").status_code, 403)


class CenarioMontagem(TestCase):
    """Cenário: turma 1º A com dois grupos, Matemática, João, Sala 1, um horário e um intervalo."""

    def setUp(self):
        from .models import Grade, Horario

        self.escola, usuario = criar_escola("Escola A")
        self.c = cliente(usuario)
        self.grade = self.c.post("/api/grades", {"nome": "2027.1"}).json()
        self.base = f"/api/grades/{self.grade['id']}"
        self.h1 = self.c.post("/api/horarios", {"turno": "manha", "inicio": "07:00", "duracao_minutos": 50}).json()["id"]
        self.rec = self.c.post(
            "/api/horarios", {"turno": "manha", "inicio": "07:50", "duracao_minutos": 20, "intervalo": True}
        ).json()["id"]
        self.turma = self.c.post(f"{self.base}/turmas", {"nome": "1º A"}).json()["id"]
        self.g1 = self.c.post(f"{self.base}/grupos", {"turma": self.turma, "nome": "Grupo 1"}).json()["id"]
        self.g2 = self.c.post(f"{self.base}/grupos", {"turma": self.turma, "nome": "Grupo 2"}).json()["id"]
        self.mat = self.c.post(f"{self.base}/disciplinas", {"nome": "Matemática"}).json()["id"]
        self.prof = self.c.post(f"{self.base}/professores", {"nome": "João"}).json()["id"]
        self.local = self.c.post("/api/locais", {"nome": "Sala 1"}).json()["id"]

    def aula(self, **extra):
        dados = {"turma": self.turma, "disciplina": self.mat, "professor": self.prof, "dia": 0, "horario": self.h1}
        dados.update(extra)
        return self.c.post(f"{self.base}/aulas", dados, format="json")


class MontagemTests(CenarioMontagem):
    def test_criar_mover_e_remover_aula(self):
        r = self.aula(local=self.local)
        self.assertEqual(r.status_code, 201, r.content)
        id_ = r.json()["id"]
        self.assertEqual(self.c.patch(f"{self.base}/aulas/{id_}", {"dia": 3}, format="json").json()["dia"], 3)
        self.assertEqual(self.c.delete(f"{self.base}/aulas/{id_}").status_code, 204)

    def test_aula_sem_local_e_sem_professor_e_permitida(self):
        self.assertEqual(self.aula(professor=None).status_code, 201)

    def test_nao_coloca_aula_no_intervalo(self):
        self.assertEqual(self.aula(horario=self.rec).status_code, 400)

    def test_turma_nao_tem_duas_aulas_no_mesmo_horario(self):
        self.assertEqual(self.aula().status_code, 201)
        self.assertEqual(self.aula().status_code, 400)
        self.assertEqual(self.aula(grupo=self.g1).status_code, 400)  # turma inteira já ocupa

    def test_grupos_diferentes_no_mesmo_horario(self):
        self.assertEqual(self.aula(grupo=self.g1).status_code, 201)
        self.assertEqual(self.aula(grupo=self.g2).status_code, 201)
        self.assertEqual(self.aula(grupo=self.g1).status_code, 400)
        self.assertEqual(self.aula().status_code, 400)  # turma inteira conflita com os grupos

    def test_aviso_de_edicao_simultanea(self):
        from .models import Grade

        versao = Grade.objects.get().versao
        self.c.post(f"{self.base}/professores", {"nome": "Outro admin mexeu"})  # versao + 1
        r = self.c.post(
            f"{self.base}/aulas",
            {"turma": self.turma, "disciplina": self.mat, "dia": 0, "horario": self.h1},
            format="json",
            HTTP_X_GRADE_VERSAO=str(versao),
        )
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()["codigo"], "grade_alterada")
        forcado = self.c.post(
            f"{self.base}/aulas",
            {"turma": self.turma, "disciplina": self.mat, "dia": 0, "horario": self.h1},
            format="json",
            HTTP_X_GRADE_VERSAO=str(versao),
            HTTP_X_FORCAR="1",
        )
        self.assertEqual(forcado.status_code, 201)

    def test_excluir_local_em_rascunho_deixa_aula_sem_local(self):
        from .models import Aula

        self.aula(local=self.local)
        self.assertEqual(self.c.delete(f"/api/locais/{self.local}").status_code, 204)
        self.assertIsNone(Aula.objects.get().local)

    def test_excluir_local_em_uso_na_publicada_e_bloqueado(self):
        from .models import Grade

        self.aula(local=self.local)
        Grade.objects.update(estado="publicada")
        self.assertEqual(self.c.delete(f"/api/locais/{self.local}").status_code, 400)

    def test_excluir_professor_deixa_aula_sem_professor(self):
        from .models import Aula

        self.aula()
        self.c.delete(f"{self.base}/professores/{self.prof}")
        self.assertIsNone(Aula.objects.get().professor)


class RestricoesTests(CenarioMontagem):
    def setUp(self):
        super().setUp()
        self.turma_b = self.c.post(f"{self.base}/turmas", {"nome": "1º B"}).json()["id"]
        self.fis = self.c.post(f"{self.base}/disciplinas", {"nome": "Física"}).json()["id"]
        self.sala2 = self.c.post("/api/locais", {"nome": "Sala 2"}).json()["id"]

    def tipos(self):
        return sorted(c["tipo"] for c in self.c.get(f"{self.base}/conflitos").json())

    def test_padroes(self):
        r = self.c.get(f"{self.base}/restricoes").json()
        self.assertEqual(r, {"professor_dois_lugares": True, "local_duplo": True, "turmas_juntas_permitido": False})

    def test_professor_em_dois_lugares_avisa_mas_nao_bloqueia(self):
        self.aula(local=self.local)
        r = self.aula(turma=self.turma_b, disciplina=self.fis, local=self.sala2)
        self.assertEqual(r.status_code, 201)
        self.assertEqual([c["tipo"] for c in r.json()["conflitos"]], ["professor_dois_lugares"])
        self.c.patch(f"{self.base}/restricoes", {"professor_dois_lugares": False}, format="json")
        self.assertEqual(self.tipos(), [])

    def test_turmas_juntas(self):
        self.aula(local=self.local)
        r = self.aula(turma=self.turma_b, local=self.local)  # mesmo professor, disciplina e local
        self.assertEqual([c["tipo"] for c in r.json()["conflitos"]], ["turmas_juntas"])
        self.c.patch(f"{self.base}/restricoes", {"turmas_juntas_permitido": True}, format="json")
        self.assertEqual(self.tipos(), [])

    def test_local_duplo(self):
        prof2 = self.c.post(f"{self.base}/professores", {"nome": "Maria"}).json()["id"]
        self.aula(local=self.local)
        r = self.aula(turma=self.turma_b, disciplina=self.fis, professor=prof2, local=self.local)
        self.assertEqual([c["tipo"] for c in r.json()["conflitos"]], ["local_duplo"])
        self.c.patch(f"{self.base}/restricoes", {"local_duplo": False}, format="json")
        self.assertEqual(self.tipos(), [])

    def test_grupos_da_mesma_turma_com_mesmo_professor_nao_sao_turmas_juntas(self):
        self.aula(grupo=self.g1, local=self.local)
        self.aula(grupo=self.g2, local=self.local)
        self.assertEqual(self.tipos(), [])

    def test_indisponibilidade_de_professor_e_local(self):
        url_p = f"{self.base}/indisponibilidades-professor"
        ind = {"professor": self.prof, "dia": 0, "horario": self.h1}
        self.assertEqual(self.c.post(url_p, ind, format="json").status_code, 201)
        self.assertEqual(self.c.post(url_p, ind, format="json").status_code, 200)  # idempotente
        self.c.post(f"{self.base}/indisponibilidades-local", {"local": self.local, "dia": 0, "horario": self.h1}, format="json")
        r = self.aula(local=self.local)
        self.assertEqual(sorted(c["tipo"] for c in r.json()["conflitos"]), ["local_indisponivel", "professor_indisponivel"])
        id_ = self.c.get(url_p).json()[0]["id"]
        self.c.delete(f"{url_p}/{id_}")
        self.assertEqual(self.tipos(), ["local_indisponivel"])


class CicloDeVidaTests(CenarioMontagem):
    def setUp(self):
        super().setUp()
        self.c.post(f"{self.base}/cargas", {"turma": self.turma, "disciplina": self.mat, "aulas_semana": 4})
        self.aula(local=self.local)
        self.c.post(
            f"{self.base}/indisponibilidades-professor", {"professor": self.prof, "dia": 3, "horario": self.h1}, format="json"
        )
        self.c.patch(f"{self.base}/restricoes", {"turmas_juntas_permitido": True}, format="json")

    def obter(self, id_=None):
        from .models import Grade

        return Grade.objects.get(pk=id_ or self.grade["id"])

    def test_copia_leva_tudo(self):
        from .models import Aula, Carga, Grupo, IndisponibilidadeProfessor, Restricoes, Turma

        r = self.c.post(f"{self.base}/copiar", {"nome": "2027.2"}, format="json")
        self.assertEqual(r.status_code, 201)
        nova = r.json()
        self.assertEqual(nova["estado"], "rascunho")
        self.assertEqual(Turma.objects.filter(grade_id=nova["id"]).count(), 1)
        self.assertEqual(Grupo.objects.filter(grade_id=nova["id"]).count(), 2)
        self.assertEqual(Carga.objects.get(grade_id=nova["id"]).aulas_semana, 4)
        aula = Aula.objects.get(grade_id=nova["id"])
        self.assertEqual(aula.turma.grade_id, nova["id"])  # aponta para a turma copiada, não a original
        self.assertEqual(aula.professor.grade_id, nova["id"])
        self.assertEqual(aula.local_id, self.local)  # locais são da escola
        self.assertEqual(IndisponibilidadeProfessor.objects.get(grade_id=nova["id"]).professor.grade_id, nova["id"])
        self.assertTrue(Restricoes.objects.get(grade_id=nova["id"]).turmas_juntas_permitido)
        self.assertEqual(Aula.objects.filter(grade_id=self.grade["id"]).count(), 1)  # original intacta

    def test_publicar_arquiva_a_anterior_e_trava_edicao(self):
        self.assertEqual(self.c.post(f"{self.base}/publicar", {}, format="json").status_code, 200)
        self.assertEqual(self.obter().estado, "publicada")
        self.assertEqual(self.c.post(f"{self.base}/turmas", {"nome": "X"}).status_code, 409)

        nova = self.c.post(f"{self.base}/copiar", {"nome": "2027.2"}, format="json").json()
        self.assertEqual(self.c.post(f"/api/grades/{nova['id']}/publicar", {}, format="json").status_code, 200)
        self.assertEqual(self.obter().estado, "arquivada")
        self.assertEqual(self.obter(nova["id"]).estado, "publicada")
        # arquivada não pode ser publicada de novo, mas pode ser copiada
        self.assertEqual(self.c.post(f"{self.base}/publicar", {}, format="json").status_code, 400)
        self.assertEqual(self.c.post(f"{self.base}/copiar", {"nome": "2028.1"}, format="json").status_code, 201)

    def test_publicar_com_restricao_quebrada_pede_confirmacao(self):
        self.c.patch(f"{self.base}/restricoes", {"turmas_juntas_permitido": False}, format="json")
        b = self.c.post(f"{self.base}/turmas", {"nome": "1º B"}).json()["id"]
        self.aula(turma=b, local=self.local)  # turmas juntas, não permitido
        r = self.c.post(f"{self.base}/publicar", {}, format="json")
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()["codigo"], "restricoes_quebradas")
        self.assertEqual(self.c.post(f"{self.base}/publicar", {"forcar": True}, format="json").status_code, 200)

    def test_agendar(self):
        r = self.c.post(f"{self.base}/agendar", {"data_publicacao": "2020-01-01T10:00"}, format="json")
        self.assertEqual(r.status_code, 400)
        r = self.c.post(f"{self.base}/agendar", {"data_publicacao": "2099-03-01T07:00"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()["data_publicacao"].startswith("2099-03-01T07:00:00-03:00"))  # America/Sao_Paulo
        r = self.c.post(f"{self.base}/agendar", {"data_publicacao": None}, format="json")
        self.assertIsNone(r.json()["data_publicacao"])

    def test_publicacao_automatica(self):
        from datetime import timedelta

        from django.utils import timezone

        from .ciclo import publicar_agendadas
        from .models import Grade

        Grade.objects.filter(pk=self.grade["id"]).update(data_publicacao=timezone.now() - timedelta(minutes=1))
        self.assertEqual(publicar_agendadas()["publicadas"], [self.grade["id"]])
        self.assertEqual(self.obter().estado, "publicada")
        self.assertIsNone(self.obter().data_publicacao)

    def test_publicacao_automatica_com_restricao_quebrada_nao_publica_e_avisa_uma_vez(self):
        from datetime import timedelta

        from django.core import mail
        from django.utils import timezone

        from .ciclo import publicar_agendadas
        from .models import Grade

        self.aula(dia=3)  # João indisponível na quinta 07:00
        Grade.objects.filter(pk=self.grade["id"]).update(data_publicacao=timezone.now() - timedelta(minutes=1))
        self.assertEqual(publicar_agendadas()["travadas"], [self.grade["id"]])
        self.assertEqual(self.obter().estado, "rascunho")
        self.assertIsNotNone(self.obter().publicacao_travada_em)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("indisponível", mail.outbox[0].body)
        self.assertEqual(mail.outbox[0].to, [self.escola.administradores.first().usuario.email])
        publicar_agendadas()
        self.assertEqual(len(mail.outbox), 1)  # não reenvia a cada minuto
        # O administrador confirma manualmente
        self.assertEqual(self.c.post(f"{self.base}/publicar", {"forcar": True}, format="json").status_code, 200)


class ConsultaPublicaTests(CenarioMontagem):
    def setUp(self):
        super().setUp()
        from rest_framework.test import APIClient

        self.anonimo = APIClient()
        self.slug = self.escola.slug
        self.aula(grupo=self.g1, local=self.local)
        self.aula(grupo=self.g2)

    def publicar(self):
        self.assertEqual(self.c.post(f"{self.base}/publicar", {"forcar": True}, format="json").status_code, 200)

    def test_sem_grade_publicada(self):
        r = self.anonimo.get(f"/api/publico/{self.slug}")
        self.assertEqual(r.status_code, 200)
        self.assertIsNone(r.json()["grade"])
        self.assertEqual(self.anonimo.get(f"/api/publico/{self.slug}/exportar").status_code, 404)

    def test_escola_inexistente(self):
        self.assertEqual(self.anonimo.get("/api/publico/nao-existe").status_code, 404)

    def test_grade_publicada_sem_login(self):
        self.publicar()
        r = self.anonimo.get(f"/api/publico/{self.slug}").json()
        self.assertEqual(r["grade"]["nome"], "2027.1")
        self.assertEqual(len(r["aulas"]), 2)
        self.assertEqual(r["professores"][0]["nome"], "João")

    def test_rascunho_nao_aparece_no_publico(self):
        self.publicar()
        rascunho = self.c.post(f"{self.base}/copiar", {"nome": "Rascunho"}, format="json").json()
        self.c.post(f"/api/grades/{rascunho['id']}/turmas", {"nome": "Turma secreta"})
        nomes = [t["nome"] for t in self.anonimo.get(f"/api/publico/{self.slug}").json()["turmas"]]
        self.assertNotIn("Turma secreta", nomes)

    def test_exportar_csv_xlsx_pdf(self):
        self.publicar()
        url = f"/api/publico/{self.slug}/exportar"
        csv = self.anonimo.get(url, {"visao": "turma", "formato": "csv", "ids": str(self.turma)})
        self.assertEqual(csv.status_code, 200)
        self.assertIn('filename="grade-2027-1-1o-a.csv"', csv["Content-Disposition"])
        texto = csv.content.decode("utf-8-sig")
        self.assertIn("Turma;Turno;Horário;Segunda", texto)
        self.assertIn("Matemática (Grupo 1) · João · Sala 1 | Matemática (Grupo 2) · João · sem local", texto)
        xlsx = self.anonimo.get(url, {"visao": "professor", "formato": "xlsx"})
        self.assertEqual(xlsx.status_code, 200)
        self.assertTrue(xlsx.content.startswith(b"PK"))
        pdf = self.anonimo.get(url, {"visao": "local", "formato": "pdf"})
        self.assertTrue(pdf.content.startswith(b"%PDF"))
        self.assertEqual(self.anonimo.get(url, {"formato": "doc"}).status_code, 400)

    def test_exportacao_em_lote_do_administrador(self):
        from openpyxl import load_workbook
        import io

        self.c.post(f"{self.base}/turmas", {"nome": "1º B"})
        r = self.c.get(f"{self.base}/exportar", {"visao": "turma", "formato": "xlsx", "ids": "todos"})
        self.assertEqual(r.status_code, 200)  # rascunho também pode ser exportado pelo administrador
        self.assertEqual(load_workbook(io.BytesIO(r.content)).sheetnames, ["1º A", "1º B"])
        self.assertEqual(self.anonimo.get(f"{self.base}/exportar").status_code, 403)
