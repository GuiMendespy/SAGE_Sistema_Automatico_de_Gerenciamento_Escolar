from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers

from .models import Administrador, Escola, Usuario, normalizar_email


class CadastroEscolaSerializer(serializers.Serializer):
    nome_escola = serializers.CharField(max_length=200)
    nome = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    senha = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_nome_escola(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Informe o nome da escola.")
        return value

    def validate_nome(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Informe seu nome.")
        return value

    def validate_email(self, value):
        value = normalizar_email(value)
        if Usuario.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Já existe uma conta com este e-mail.")
        return value

    def validate(self, attrs):
        provisorio = Usuario(email=attrs["email"], nome=attrs["nome"])
        try:
            password_validation.validate_password(attrs["senha"], user=provisorio)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"senha": list(exc.messages)})
        return attrs

    @transaction.atomic
    def create(self, data):
        usuario = Usuario.objects.create_user(email=data["email"], password=data["senha"], nome=data["nome"])
        escola = Escola.objects.create(nome=data["nome_escola"], slug=Escola.gerar_slug(data["nome_escola"]))
        Administrador.objects.create(escola=escola, usuario=usuario, papel=Administrador.Papel.PRINCIPAL)
        return usuario


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    senha = serializers.CharField(write_only=True, trim_whitespace=False)


def dados_sessao(usuario):
    administracoes = usuario.administracoes.select_related("escola").order_by("criado_em")
    return {
        "usuario": {"id": usuario.id, "nome": usuario.nome, "email": usuario.email},
        "escolas": [
            {
                "id": a.escola.id,
                "nome": a.escola.nome,
                "slug": a.escola.slug,
                "papel": a.papel,
            }
            for a in administracoes
        ],
    }
