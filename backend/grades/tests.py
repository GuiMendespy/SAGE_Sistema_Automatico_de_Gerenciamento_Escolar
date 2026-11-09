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
