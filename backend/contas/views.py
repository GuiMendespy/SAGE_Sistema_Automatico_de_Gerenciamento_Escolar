from django.contrib.auth import authenticate, login, logout
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import normalizar_email
from .serializers import CadastroEscolaSerializer, LoginSerializer, dados_sessao


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    """Garante que o navegador recebeu o cookie csrftoken antes de qualquer POST."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(csrf_protect, name="dispatch")
class CadastroView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = CadastroEscolaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        usuario = serializer.save()
        login(request, usuario, backend="django.contrib.auth.backends.ModelBackend")
        return Response(dados_sessao(usuario), status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        usuario = authenticate(
            request,
            email=normalizar_email(serializer.validated_data["email"]),
            password=serializer.validated_data["senha"],
        )
        if usuario is None:
            return Response({"detail": "E-mail ou senha incorretos."}, status=status.HTTP_400_BAD_REQUEST)
        login(request, usuario)
        return Response(dados_sessao(usuario))


class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    def get(self, request):
        return Response(dados_sessao(request.user))
