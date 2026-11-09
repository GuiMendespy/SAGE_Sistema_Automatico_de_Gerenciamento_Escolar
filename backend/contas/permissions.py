from rest_framework.permissions import BasePermission

from .models import Administrador


class EhAdministrador(BasePermission):
    """Exige um administrador de escola e define request.escola e request.administrador.

    Toda consulta de dados da escola deve filtrar por request.escola (isolamento entre escolas).
    """

    message = "Você não é administrador de nenhuma escola."

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        admin = (
            Administrador.objects.select_related("escola")
            .filter(usuario=request.user)
            .order_by("criado_em")
            .first()
        )
        if admin is None:
            return False
        request.administrador = admin
        request.escola = admin.escola
        return True


class EhAdministradorPrincipal(EhAdministrador):
    message = "Apenas o administrador principal pode fazer isso."

    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.administrador.papel == Administrador.Papel.PRINCIPAL
