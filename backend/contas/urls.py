from django.urls import path

from . import administradores, views

urlpatterns = [
    path("csrf", views.CsrfView.as_view()),
    path("cadastro", views.CadastroView.as_view()),
    path("login", views.LoginView.as_view()),
    path("logout", views.LogoutView.as_view()),
    path("me", views.MeView.as_view()),
    path("senha/esqueci", administradores.EsqueciSenhaView.as_view()),
    path("senha/redefinir", administradores.RedefinirSenhaView.as_view()),
]
