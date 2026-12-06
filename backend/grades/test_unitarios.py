from datetime import time

from django.test import SimpleTestCase

from .models import Grade, Horario


# ==================================================
# CNT03 - Permissão de Edição das Grades
# ==================================================

class GradeUnitTests(SimpleTestCase):

    # CNT03-CT1
    def test_grade_rascunho_editavel(self):
        grade = Grade(
            estado=Grade.Estado.RASCUNHO
        )

        self.assertTrue(grade.editavel)

    # CNT03-CT2
    def test_grade_publicada_nao_editavel(self):
        grade = Grade(
            estado=Grade.Estado.PUBLICADA
        )

        self.assertFalse(grade.editavel)

    # CNT03-CT3
    def test_grade_arquivada_nao_editavel(self):
        grade = Grade(
            estado=Grade.Estado.ARQUIVADA
        )

        self.assertFalse(grade.editavel)


# ==================================================
# CNT04 - Cálculo do Horário de Término das Aulas
# ==================================================

class HorarioUnitTests(SimpleTestCase):

    # CNT04-CT1
    def test_calcular_horario_final(self):
        horario = Horario(
            inicio=time(7, 30),
            duracao_minutos=50
        )

        self.assertEqual(
            horario.fim,
            time(8, 20)
        )