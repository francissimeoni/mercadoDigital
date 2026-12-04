package ar.com.mercadodigital.backend.dto.response;

import java.util.List;
import java.util.UUID;

public record PublicFinanciacionResponse(String precioContadoArs, String condiciones, UUID destacadoId, List<Plan> planes) {
    public record Plan(UUID id, String nombre, int cuotas, String valorCuotaArs,
            String totalFinanciadoArs, boolean cuotaAproximada, boolean sinInteres) { }
    public static PublicFinanciacionResponse vacia(String precio) {
        return new PublicFinanciacionResponse(precio, null, null, List.of());
    }
}
