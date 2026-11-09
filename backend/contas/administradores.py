"""Administradores da escola: convites, remoção, transferência de propriedade e recuperação de senha."""

from django.conf import settings
from django.contrib.auth import login, password_validation
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.csrf import csrf_protect
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Administrador, Convite, Usuario, normalizar_email
from .permissions import EhAdministrador
from .serializers import dados_sessao


def link_convite(convite):
    return f"{settings.FRONTEND_URL}/convite/{convite.token}"


def _so_principal(request):
    if request.administrador.papel != Administrador.Papel.PRINCIPAL:
        raise PermissionDenied("Apenas o administrador principal pode fazer isso.")


def _validar_senha(senha, usuario):
    try:
        password_validation.validate_password(senha, user=usuario)
    except DjangoValidationError as exc:
        raise ValidationError({"senha": list(exc.messages)})


# ---------- Administradores ----------
class AdministradoresView(APIView):
    """GET /api/administradores: lista os administradores da escola."""

    permission_classes = [EhAdministrador]

    def get(self, request):
        admins = Administrador.objects.filter(escola=request.escola).select_related("usuario").order_by("criado_em")
        return Response(
            [
                {
                    "id": a.id,
                    "nome": a.usuario.nome,
                    "email": a.usuario.email,
                    "papel": a.papel,
                    "eu": a.usuario_id == request.user.id,
                    "desde": a.criado_em,
                }
                for a in admins
            ]
        )


class AdministradorView(APIView):
    """DELETE /api/administradores/<id>: o principal remove um administrador comum."""

    permission_classes = [EhAdministrador]

    @transaction.atomic
    def delete(self, request, pk):
        _so_principal(request)
        alvo = get_object_or_404(Administrador, pk=pk, escola=request.escola)
        if alvo.papel == Administrador.Papel.PRINCIPAL:
            raise ValidationError({"detail": ["O administrador principal não pode ser removido."]})
        usuario = alvo.usuario
        alvo.delete()
        # Sem outra escola, a conta não tem mais uso: remove para liberar o e-mail para um novo convite.
        if not usuario.administracoes.exists() and not usuario.is_staff:
            usuario.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class TransferirView(APIView):
    """POST /api/administradores/<id>/transferir: o principal passa a propriedade; vira administrador comum."""

    permission_classes = [EhAdministrador]

    @transaction.atomic
    def post(self, request, pk):
        _so_principal(request)
        alvo = get_object_or_404(Administrador, pk=pk, escola=request.escola)
        if alvo.pk == request.administrador.pk:
            raise ValidationError({"detail": ["Você já é o administrador principal."]})
        Administrador.objects.filter(pk=request.administrador.pk).update(papel=Administrador.Papel.COMUM)
        Administrador.objects.filter(pk=alvo.pk).update(papel=Administrador.Papel.PRINCIPAL)
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------- Convites ----------
def _convite_json(c):
    return {"id": c.id, "link": link_convite(c), "criado_em": c.criado_em, "expira_em": c.expira_em}


class ConvitesView(APIView):
    """GET lista convites pendentes; POST gera um novo link (só o principal)."""

    permission_classes = [EhAdministrador]

    def get(self, request):
        _so_principal(request)
        pendentes = Convite.objects.filter(escola=request.escola, usado_em__isnull=True, expira_em__gt=timezone.now())
        return Response([_convite_json(c) for c in pendentes])

    def post(self, request):
        _so_principal(request)
        convite = Convite.objects.create(escola=request.escola, criado_por=request.user)
        return Response(_convite_json(convite), status=status.HTTP_201_CREATED)


class ConviteView(APIView):
    """DELETE /api/convites/<id>: cancela um convite pendente."""

    permission_classes = [EhAdministrador]

    def delete(self, request, pk):
        _so_principal(request)
        get_object_or_404(Convite, pk=pk, escola=request.escola, usado_em__isnull=True).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AceitarConviteSerializer(serializers.Serializer):
    nome = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    senha = serializers.CharField(trim_whitespace=False)

    def validate_email(self, value):
        value = normalizar_email(value)
        if Usuario.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Já existe uma conta com este e-mail.")
        return value


@method_decorator(csrf_protect, name="dispatch")
class AceitarConviteView(APIView):
    """GET mostra a escola do convite; POST cria o login do convidado (administrador comum) e já entra."""

    permission_classes = [AllowAny]

    def _convite(self, token, travar=False):
        qs = Convite.objects.select_related("escola")
        if travar:
            qs = qs.select_for_update(of=("self",))  # evita uso duplo simultâneo do mesmo convite
        convite = qs.filter(token=token).first()
        if convite is None or not convite.valido:
            motivo = "Este convite já foi usado." if convite and convite.usado_em else "Convite inválido ou expirado."
            raise ValidationError({"detail": [motivo]})
        return convite

    def get(self, request, token):
        convite = self._convite(token)
        return Response({"escola": convite.escola.nome, "expira_em": convite.expira_em})

    @transaction.atomic
    def post(self, request, token):
        convite = self._convite(token, travar=True)
        s = AceitarConviteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        dados = s.validated_data
        _validar_senha(dados["senha"], Usuario(email=dados["email"], nome=dados["nome"]))
        usuario = Usuario.objects.create_user(email=dados["email"], password=dados["senha"], nome=dados["nome"].strip())
        Administrador.objects.create(escola=convite.escola, usuario=usuario, papel=Administrador.Papel.COMUM)
        convite.usado_em = timezone.now()
        convite.usado_por = usuario
        convite.save(update_fields=["usado_em", "usado_por"])
        login(request, usuario, backend="django.contrib.auth.backends.ModelBackend")
        return Response(dados_sessao(usuario), status=status.HTTP_201_CREATED)


# ---------- Recuperação de senha ----------
@method_decorator(csrf_protect, name="dispatch")
class EsqueciSenhaView(APIView):
    """POST {email}: envia o link de redefinição. Responde igual exista ou não a conta."""

    permission_classes = [AllowAny]

    def post(self, request):
        email = normalizar_email(request.data.get("email"))
        usuario = Usuario.objects.filter(email__iexact=email, is_active=True).first() if email else None
        if usuario:
            uid = urlsafe_base64_encode(force_bytes(usuario.pk))
            token = default_token_generator.make_token(usuario)
            link = f"{settings.FRONTEND_URL}/redefinir-senha?uid={uid}&token={token}"
            send_mail(
                subject="Redefinição de senha — SAGE",
                message=(
                    f"Olá, {usuario.nome}.\n\nPara criar uma nova senha, acesse:\n{link}\n\n"
                    "Se você não pediu a redefinição, ignore este e-mail."
                ),
                from_email=None,
                recipient_list=[usuario.email],
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(csrf_protect, name="dispatch")
class RedefinirSenhaView(APIView):
    """POST {uid, token, senha}: define a nova senha."""

    permission_classes = [AllowAny]

    def post(self, request):
        try:
            pk = force_str(urlsafe_base64_decode(request.data.get("uid", "")))
            usuario = Usuario.objects.get(pk=pk)
        except (ValueError, TypeError, OverflowError, Usuario.DoesNotExist):
            usuario = None
        if usuario is None or not default_token_generator.check_token(usuario, request.data.get("token", "")):
            raise ValidationError({"detail": ["Link inválido ou expirado. Peça um novo."]})
        senha = request.data.get("senha", "")
        _validar_senha(senha, usuario)
        usuario.set_password(senha)
        usuario.save(update_fields=["password"])
        return Response(status=status.HTTP_204_NO_CONTENT)
