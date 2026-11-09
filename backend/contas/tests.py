from django.test import Client, TestCase

from .models import Administrador, Escola, Usuario

DADOS = {
    "nome_escola": "Escola Dr. Romildo Veloso",
    "nome": "Maria Souza",
    "email": "Maria@Exemplo.com",
    "senha": "umaSenhaBoa#2026",
}


class CadastroLoginTests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)

    def csrf(self):
        self.client.get("/api/auth/csrf")
        return self.client.cookies["csrftoken"].value

    def post(self, url, data):
        return self.client.post(url, data, content_type="application/json", HTTP_X_CSRFTOKEN=self.csrf())

    def test_cadastro_cria_escola_e_admin_principal_e_ja_loga(self):
        resp = self.post("/api/auth/cadastro", DADOS)
        self.assertEqual(resp.status_code, 201, resp.content)
        escola = Escola.objects.get()
        self.assertEqual(escola.slug, "escola-dr-romildo-veloso")
        admin = Administrador.objects.get()
        self.assertEqual(admin.papel, Administrador.Papel.PRINCIPAL)
        self.assertEqual(admin.usuario.email, "maria@exemplo.com")
        me = self.client.get("/api/auth/me")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["escolas"][0]["papel"], "principal")

    def test_cadastro_sem_csrf_e_recusado(self):
        resp = self.client.post("/api/auth/cadastro", DADOS, content_type="application/json")
        self.assertEqual(resp.status_code, 403)
        self.assertFalse(Escola.objects.exists())

    def test_email_duplicado_e_recusado(self):
        self.post("/api/auth/cadastro", DADOS)
        self.client.post("/api/auth/logout", HTTP_X_CSRFTOKEN=self.csrf())
        resp = self.post("/api/auth/cadastro", {**DADOS, "email": "maria@exemplo.com", "nome_escola": "Outra"})
        self.assertEqual(resp.status_code, 400)
        self.assertIn("email", resp.json())

    def test_senha_fraca_e_recusada(self):
        resp = self.post("/api/auth/cadastro", {**DADOS, "senha": "123"})
        self.assertEqual(resp.status_code, 400)
        self.assertIn("senha", resp.json())
        self.assertFalse(Usuario.objects.exists())

    def test_slug_repetido_ganha_sufixo(self):
        self.post("/api/auth/cadastro", DADOS)
        self.client.post("/api/auth/logout", HTTP_X_CSRFTOKEN=self.csrf())
        self.post("/api/auth/cadastro", {**DADOS, "email": "outra@exemplo.com"})
        self.assertEqual(
            sorted(Escola.objects.values_list("slug", flat=True)),
            ["escola-dr-romildo-veloso", "escola-dr-romildo-veloso-2"],
        )

    def test_login_logout_e_me(self):
        self.post("/api/auth/cadastro", DADOS)
        self.client.post("/api/auth/logout", HTTP_X_CSRFTOKEN=self.csrf())
        self.assertEqual(self.client.get("/api/auth/me").status_code, 403)

        errado = self.post("/api/auth/login", {"email": DADOS["email"], "senha": "errada"})
        self.assertEqual(errado.status_code, 400)

        ok = self.post("/api/auth/login", {"email": "MARIA@exemplo.com", "senha": DADOS["senha"]})
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.json()["escolas"][0]["nome"], DADOS["nome_escola"])
        self.assertEqual(self.client.get("/api/auth/me").status_code, 200)
