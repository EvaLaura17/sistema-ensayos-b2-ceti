from rest_framework.routers import DefaultRouter
from .views import ConsignaViewSet, GrupoViewSet, PeriodoAcademicoViewSet

router = DefaultRouter()
router.register("consignas", ConsignaViewSet, basename="consigna")
router.register("grupos", GrupoViewSet, basename="grupo")
router.register("periodos", PeriodoAcademicoViewSet, basename="periodo")

urlpatterns = router.urls
