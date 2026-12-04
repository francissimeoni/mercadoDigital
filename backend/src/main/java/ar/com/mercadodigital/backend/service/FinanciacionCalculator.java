package ar.com.mercadodigital.backend.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Component;
import ar.com.mercadodigital.backend.dto.FinanciacionAdminDto.Plan;
import ar.com.mercadodigital.backend.dto.response.PublicFinanciacionResponse;
import ar.com.mercadodigital.backend.entity.StorefrontFinanciacion;
import ar.com.mercadodigital.backend.exception.BadRequestException;

@Component
public class FinanciacionCalculator {
    public PublicFinanciacionResponse calcular(BigDecimal contado, StorefrontFinanciacion config) {
        if (config == null || !config.isHabilitada()) return PublicFinanciacionResponse.vacia(contado == null ? null : contado.toPlainString());
        return calcular(contado, true, config.getCondiciones(), config.getPlanes().stream()
                .map(p -> new Plan(p.getId(), p.getNombre(), p.getCuotas(), p.getRecargoPorcentaje(), p.isActivo(), p.isDestacado())).toList());
    }

    public PublicFinanciacionResponse calcular(BigDecimal contado, boolean habilitada, String condiciones, List<Plan> planes) {
        if (!habilitada || contado == null) return PublicFinanciacionResponse.vacia(contado == null ? null : contado.toPlainString());
        var activos = planes.stream().filter(Plan::activo)
                .sorted(Comparator.comparingInt(Plan::cuotas).thenComparing(p -> p.id().toString())).toList();
        if (activos.isEmpty()) return PublicFinanciacionResponse.vacia(contado.toPlainString());
        var destacado = activos.stream().filter(Plan::destacado).findFirst()
                .orElseGet(() -> activos.stream().sorted(Comparator.comparingInt(Plan::cuotas).reversed()
                        .thenComparing(p -> p.id().toString())).findFirst().orElseThrow());
        var opciones = activos.stream().map(p -> {
            BigDecimal total = contado.multiply(BigDecimal.ONE.add(p.recargoPorcentaje().movePointLeft(2)))
                    .setScale(2, RoundingMode.HALF_UP);
            if (total.precision() - total.scale() > 17) throw new BadRequestException("El total financiado supera el importe admitido.");
            BigDecimal cuota = total.divide(BigDecimal.valueOf(p.cuotas()), 2, RoundingMode.HALF_UP);
            if (cuota.signum() <= 0) throw new BadRequestException("El valor de la cuota debe ser mayor que cero.");
            boolean aproximada = cuota.multiply(BigDecimal.valueOf(p.cuotas())).compareTo(total) != 0;
            return new PublicFinanciacionResponse.Plan(p.id(), p.nombre(), p.cuotas(), cuota.toPlainString(),
                    total.toPlainString(), aproximada, p.recargoPorcentaje().signum() == 0);
        }).toList();
        return new PublicFinanciacionResponse(contado.toPlainString(), condiciones, destacado.id(), opciones);
    }
}
