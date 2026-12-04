package ar.com.mercadodigital.backend.service;

import static org.junit.jupiter.api.Assertions.*;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import com.fasterxml.jackson.databind.ObjectMapper;
import ar.com.mercadodigital.backend.dto.FinanciacionAdminDto.Plan;
import ar.com.mercadodigital.backend.exception.BadRequestException;

class FinanciacionCalculatorTest {
    private final FinanciacionCalculator calculator = new FinanciacionCalculator();
    Plan plan(String id, int cuotas, String recargo, boolean activo, boolean destacado) {
        return new Plan(UUID.fromString("00000000-0000-0000-0000-" + id), "Zeta", cuotas, new BigDecimal(recargo), activo, destacado);
    }
    @Test void calculaRecargoSobreElPrecioFinalConConversionYEnvio() {
        var contado = new CatalogoPrecioCalculator().calcular("USD", new BigDecimal("100"), false,
                new BigDecimal("1200.123456"), new BigDecimal("5000")).precioPublicoArs();
        var result = calculator.calcular(contado, true, null, List.of(plan("000000000001", 6, "20", true, false)));
        assertEquals("125012.35", result.precioContadoArs());
        assertEquals("150014.82", result.planes().get(0).totalFinanciadoArs());
        assertEquals("25002.47", result.planes().get(0).valorCuotaArs());
        assertFalse(result.planes().get(0).sinInteres());
        assertFalse(result.planes().get(0).cuotaAproximada());
    }
    @Test void redondeaHalfUpEInformaCuotaAproximadaSinModificarTotal() {
        var result = calculator.calcular(new BigDecimal("100.00"), true, null, List.of(plan("000000000001", 3, "0", true, false)));
        assertEquals("33.33", result.planes().get(0).valorCuotaArs());
        assertEquals("100.00", result.planes().get(0).totalFinanciadoArs());
        assertTrue(result.planes().get(0).cuotaAproximada());
        assertTrue(result.planes().get(0).sinInteres());
        var half = calculator.calcular(new BigDecimal("1.00"), true, null, List.of(plan("000000000001", 1, "0.50", true, false)));
        assertEquals("1.01", half.planes().get(0).valorCuotaArs());
    }
    @Test void conservaPrecisionDeImportesGrandes() {
        var result = calculator.calcular(new BigDecimal("900719925474099.99"), true, null, List.of(plan("000000000001", 3, "20", true, false)));
        assertEquals("1080863910568919.99", result.planes().get(0).totalFinanciadoArs());
        assertEquals("360287970189640.00", result.planes().get(0).valorCuotaArs());
        assertTrue(result.planes().get(0).cuotaAproximada());
    }
    @Test void ocultaDesactivadaSinActivosYSinProducto() {
        var plan = plan("000000000001", 3, "0", true, false);
        assertTrue(calculator.calcular(new BigDecimal("100"), false, "No exponer", List.of(plan)).planes().isEmpty());
        assertNull(calculator.calcular(new BigDecimal("100"), false, "No exponer", List.of(plan)).condiciones());
        assertTrue(calculator.calcular(new BigDecimal("100"), true, null, List.of()).planes().isEmpty());
        assertTrue(calculator.calcular(null, true, null, List.of(plan)).planes().isEmpty());
    }
    @Test void aceptaMismasCuotasYDesempataPorIdConDestacadoExplicitoPrioritario() {
        var a = plan("000000000001", 12, "30", true, false);
        var b = plan("000000000002", 12, "20", true, false);
        var c = plan("000000000003", 3, "10", true, true);
        var inactivo = plan("000000000004", 24, "10", false, false);
        var automatico = calculator.calcular(new BigDecimal("100"), true, null, List.of(b, inactivo, a));
        assertEquals(a.id(), automatico.destacadoId()); assertEquals(2, automatico.planes().size());
        assertEquals(c.id(), calculator.calcular(new BigDecimal("100"), true, null, List.of(a, b, c)).destacadoId());
    }
    @Test void contratoPublicoNoExponePorcentajes() throws Exception {
        var result = calculator.calcular(new BigDecimal("100.00"), true, "Visa", List.of(plan("000000000001", 6, "20", true, false)));
        var json = new ObjectMapper().valueToTree(result);
        assertEquals(List.of("id", "nombre", "cuotas", "valorCuotaArs", "totalFinanciadoArs", "cuotaAproximada", "sinInteres"),
                new ObjectMapper().convertValue(json.get("planes").get(0), java.util.LinkedHashMap.class).keySet().stream().toList());
    }
    @Test void rechazaTotalFueraDeRangoYCuotaCero() {
        assertThrows(BadRequestException.class, () -> calculator.calcular(new BigDecimal("99999999999999999.99"), true, null,
                List.of(plan("000000000001", 3, "100", true, false))));
        assertThrows(BadRequestException.class, () -> calculator.calcular(new BigDecimal("0.01"), true, null,
                List.of(plan("000000000001", 120, "0", true, false))));
    }
}
