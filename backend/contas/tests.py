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


class AdministradoresTests(TestCase):
    def setUp(self):
        from rest_framework.test import APIClient

        self.client = Client(enforce_csrf_checks=True)
        self.client.get("/api/auth/csrf")
        self.post("/api/auth/cadastro", DADOS)
        self.principal = self.client  # já logado como principal
        self.anonimo = APIClient()

    def post(self, url, data=None, cliente=None):
        c = cliente or self.client
        return c.post(url, data or {}, content_type="application/json", HTTP_X_CSRFTOKEN=c.cookies["csrftoken"].value)

    def convidar(self):
        r = self.post("/api/convites")
        self.assertEqual(r.status_code, 201)
        return r.json()["link"].rsplit("/", 1)[1]

    def aceitar(self, token, email="joao@exemplo.com"):
        c = Client(enforce_csrf_checks=True)
        c.get("/api/auth/csrf")
        r = self.post(f"/api/convites/aceitar/{token}", {"nome": "João", "email": email, "senha": "outraSenha#2026"}, c)
        return r, c

    def test_convite_uso_unico(self):
        token = self.convidar()
        self.assertEqual(self.anonimo.get(f"/api/convites/aceitar/{token}").json()["escola"], DADOS["nome_escola"])
        r, comum = self.aceitar(token)
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.json()["escolas"][0]["papel"], "comum")
        self.assertEqual(comum.get("/api/auth/me").status_code, 200)  # já entra logado
        r2, _ = self.aceitar(token, email="outro@exemplo.com")
        self.assertEqual(r2.status_code, 400)
        self.assertIn("já foi usado", r2.json()["detail"][0])

    def test_convite_expira_em_7_dias(self):
        from datetime import timedelta

        from django.utils import timezone

        from .models import Convite

        token = self.convidar()
        convite = Convite.objects.get(token=token)
        self.assertAlmostEqual(
            (convite.expira_em - timezone.now()).total_seconds(), timedelta(days=7).total_seconds(), delta=60
        )
        Convite.objects.filter(pk=convite.pk).update(expira_em=timezone.now() - timedelta(seconds=1))
        r, _ = self.aceitar(token)
        self.assertEqual(r.status_code, 400)

    def test_comum_nao_convida_nem_remove(self):
        _, comum = self.aceitar(self.convidar())
        self.assertEqual(self.post("/api/convites", cliente=comum).status_code, 403)
        admins = comum.get("/api/administradores").json()
        principal = next(a for a in admins if a["papel"] == "principal")
        r = comum.delete(f"/api/administradores/{principal['id']}", HTTP_X_CSRFTOKEN=comum.cookies["csrftoken"].value)
        self.assertEqual(r.status_code, 403)
        # mas pode editar grades
        self.assertEqual(self.post("/api/grades", {"nome": "2027.1"}, comum).status_code, 201)

    def test_principal_remove_comum_mas_nao_a_si(self):
        self.aceitar(self.convidar())
        admins = self.principal.get("/api/administradores").json()
        eu = next(a for a in admins if a["eu"])
        comum = next(a for a in admins if not a["eu"])
        tok = self.principal.cookies["csrftoken"].value
        self.assertEqual(self.principal.delete(f"/api/administradores/{eu['id']}", HTTP_X_CSRFTOKEN=tok).status_code, 400)
        self.assertEqual(self.principal.delete(f"/api/administradores/{comum['id']}", HTTP_X_CSRFTOKEN=tok).status_code, 204)
        self.assertFalse(Usuario.objects.filter(email="joao@exemplo.com").exists())  # e-mail liberado

    def test_transferir_propriedade(self):
        _, novo = self.aceitar(self.convidar())
        alvo = next(a for a in self.principal.get("/api/administradores").json() if not a["eu"])
        self.assertEqual(self.post(f"/api/administradores/{alvo['id']}/transferir").status_code, 204)
        papeis = {a["email"]: a["papel"] for a in self.principal.get("/api/administradores").json()}
        self.assertEqual(papeis, {"maria@exemplo.com": "comum", "joao@exemplo.com": "principal"})
        self.assertEqual(self.post("/api/convites").status_code, 403)  # antiga principal não convida mais
        self.assertEqual(self.post("/api/convites", cliente=novo).status_code, 201)

    def test_isolamento(self):
        token = self.convidar()
        outro = Client(enforce_csrf_checks=True)
        outro.get("/api/auth/csrf")
        self.post("/api/auth/cadastro", {**DADOS, "email": "b@b.com", "nome_escola": "Outra"}, outro)
        self.assertEqual(len(outro.get("/api/administradores").json()), 1)
        from .models import Convite

        c = Convite.objects.get(token=token)
        r = outro.delete(f"/api/convites/{c.id}", HTTP_X_CSRFTOKEN=outro.cookies["csrftoken"].value)
        self.assertEqual(r.status_code, 404)


class RecuperarSenhaTests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)
        self.client.get("/api/auth/csrf")
        tok = self.client.cookies["csrftoken"].value
        self.client.post("/api/auth/cadastro", DADOS, content_type="application/json", HTTP_X_CSRFTOKEN=tok)
        self.client.post("/api/auth/logout", HTTP_X_CSRFTOKEN=self.client.cookies["csrftoken"].value)

    def post(self, url, data):
        return self.client.post(url, data, content_type="application/json", HTTP_X_CSRFTOKEN=self.client.cookies["csrftoken"].value)

    def test_fluxo_completo(self):
        import re

        from django.core import mail

        self.assertEqual(self.post("/api/auth/senha/esqueci", {"email": "nao@existe.com"}).status_code, 204)
        self.assertEqual(len(mail.outbox), 0)
        self.assertEqual(self.post("/api/auth/senha/esqueci", {"email": "MARIA@exemplo.com"}).status_code, 204)
        self.assertEqual(len(mail.outbox), 1)
        uid, token = re.search(r"uid=([^&]+)&token=(\S+)", mail.outbox[0].body).groups()
        self.assertEqual(self.post("/api/auth/senha/redefinir", {"uid": uid, "token": token, "senha": "123"}).status_code, 400)
        ok = self.post("/api/auth/senha/redefinir", {"uid": uid, "token": token, "senha": "novaSenha#2026"})
        self.assertEqual(ok.status_code, 204)
        # token não serve duas vezes (muda com a senha)
        self.assertEqual(self.post("/api/auth/senha/redefinir", {"uid": uid, "token": token, "senha": "maisUma#2026"}).status_code, 400)
        login = self.post("/api/auth/login", {"email": DADOS["email"], "senha": "novaSenha#2026"})
        self.assertEqual(login.status_code, 200)
