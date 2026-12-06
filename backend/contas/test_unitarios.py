from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from django.test import SimpleTestCase

from .models import Convite, normalizar_email


# ==================================================
# CNT01 - Normalização de E-mails
# ==================================================

class NormalizarEmailUnitTests(SimpleTestCase):

    # CNT01-CT1
    def test_normalizar_email_maiusculo(self):
        resultado = normalizar_email("Maria@Exemplo.COM")

        self.assertEqual(resultado, "maria@exemplo.com")

    # CNT01-CT2
    def test_normalizar_email_com_espacos(self):
        resultado = normalizar_email(" maria@exemplo.com ")

        self.assertEqual(resultado, "maria@exemplo.com")

    # CNT01-CT3
    def test_normalizar_email_nulo(self):
        resultado = normalizar_email(None)

        self.assertEqual(resultado, "")


# ==================================================
# CNT02 - Validação de Convites
# ==================================================

class ConviteUnitTests(SimpleTestCase):

    def setUp(self):
        self.agora = datetime(
            2026, 12, 6, 12, 0,
            tzinfo=timezone.utc
        )

        self.convite = Convite(
            expira_em=self.agora + timedelta(days=7),
            usado_em=None
        )

    # CNT02-CT1
    def test_convite_valido(self):
        with patch(
            "contas.models.timezone.now",
            return_value=self.agora
        ):
            self.assertTrue(self.convite.valido)

    # CNT02-CT2
    def test_convite_expirado(self):
        self.convite.expira_em = self.agora

        with patch(
            "contas.models.timezone.now",
            return_value=self.agora
        ):
            self.assertFalse(self.convite.valido)

    # CNT02-CT3
    def test_convite_ja_utilizado(self):
        self.convite.usado_em = self.agora

        with patch(
            "contas.models.timezone.now",
            return_value=self.agora
        ):
            self.assertFalse(self.convite.valido)