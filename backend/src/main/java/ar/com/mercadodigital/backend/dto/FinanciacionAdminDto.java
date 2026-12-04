package ar.com.mercadodigital.backend.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import ar.com.mercadodigital.backend.dto.response.PublicFinanciacionResponse;

/** Exclusivamente privado: el porcentaje nunca forma parte del contrato público. */
public final class FinanciacionAdminDto {
    private FinanciacionAdminDto() { }
    public record Plan(@NotNull UUID id, @Size(max = 80) String nombre,
            @Min(1) @Max(120) int cuotas,
            @NotNull @DecimalMin("0") @DecimalMax("10000") @Digits(integer = 5, fraction = 2)
            @JsonFormat(shape = JsonFormat.Shape.STRING) BigDecimal recargoPorcentaje,
            boolean activo, boolean destacado) { }
    public record Config(boolean habilitada, String condiciones, long version, List<Plan> planes) { }
    public record Input(boolean habilitada, @Size(max = 1000) String condiciones,
            @NotNull @Min(-1) Long version, @NotNull @Size(max = 30) List<@NotNull @Valid Plan> planes,
            UUID productoId, @Size(max = 64) String previewToken) { }
    public record Preview(UUID productoId, String nombreProducto, String precioContadoArs,
            PublicFinanciacionResponse financiacion, String token) { }
}
