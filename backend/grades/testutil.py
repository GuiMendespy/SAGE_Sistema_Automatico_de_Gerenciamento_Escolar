"""Utilitários compartilhados pelos testes do app grades."""

from rest_framework.test import APIClient

from contas.models import Administrador, Escola, Usuario


def criar_escola(nome="Escola A", email=None, papel=Administrador.Papel.PRINCIPAL):
    email = email or f"admin@{nome.lower().replace(' ', '')}.com"
    usuario = Usuario.objects.create_user(email=email, password="senhaForte#2026", nome="Admin")
    escola = Escola.objects.create(nome=nome, slug=Escola.gerar_slug(nome))
    Administrador.objects.create(escola=escola, usuario=usuario, papel=papel)
    return escola, usuario


def cliente(usuario):
    c = APIClient()
    c.force_authenticate(usuario)
    return c
