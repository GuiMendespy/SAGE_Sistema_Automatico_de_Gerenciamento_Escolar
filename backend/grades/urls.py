from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter(trailing_slash=False)
router.register("locais", views.LocalViewSet, basename="local")
router.register("horarios", views.HorarioViewSet, basename="horario")
router.register("grades", views.GradeViewSet, basename="grade")

GRADE = r"grades/(?P<grade_id>\d+)"
router.register(f"{GRADE}/turmas", views.TurmaViewSet, basename="turma")
router.register(f"{GRADE}/grupos", views.GrupoViewSet, basename="grupo")
router.register(f"{GRADE}/professores", views.ProfessorViewSet, basename="professor")
router.register(f"{GRADE}/disciplinas", views.DisciplinaViewSet, basename="disciplina")
router.register(f"{GRADE}/cargas", views.CargaViewSet, basename="carga")
router.register(f"{GRADE}/aulas", views.AulaViewSet, basename="aula")

router.register(f"{GRADE}/indisponibilidades-professor", views.IndisponibilidadeProfessorViewSet, basename="indisp-prof")
router.register(f"{GRADE}/indisponibilidades-local", views.IndisponibilidadeLocalViewSet, basename="indisp-local")
router.register(f"{GRADE}/conflitos", views.ConflitosViewSet, basename="conflito")

urlpatterns = [
    path(
        "grades/<int:grade_id>/restricoes",
        views.RestricoesViewSet.as_view({"get": "obter", "patch": "alterar"}),
        name="restricoes",
    ),
    *router.urls,
]
