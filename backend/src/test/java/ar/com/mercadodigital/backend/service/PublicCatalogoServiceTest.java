package ar.com.mercadodigital.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import ar.com.mercadodigital.backend.dto.response.PublicCatalogoItemResponse;
import ar.com.mercadodigital.backend.dto.response.PublicProductoDetalleResponse;
import ar.com.mercadodigital.backend.entity.RevendedorProducto;
import ar.com.mercadodigital.backend.exception.ResourceNotFoundException;
import ar.com.mercadodigital.backend.repository.RevendedorProductoRepository;

@ExtendWith(MockitoExtension.class)
class PublicCatalogoServiceTest {
    @Mock private ar.com.mercadodigital.backend.repository.StorefrontFinanciacionRepository financiaciones;
    @org.mockito.Spy private FinanciacionCalculator financiacionCalculator = new FinanciacionCalculator();
    @Mock private CatalogoPublicoService catalogoIndependiente;
    @Mock private CatalogoModoService modoCatalogo;

    @Mock
    private StorefrontService storefrontService;

    @Mock
    private CatalogoService catalogoService;
    @Mock
    private RevendedorProductoRepository productoPropioRepository;
    @Mock
    private CostoEnvioService costoEnvioService;
    @Mock
    private PspConfigService pspConfigService;

    @InjectMocks
    private PublicCatalogoService publicCatalogoService;

    @Test
    void listadoPublicoExponeSoloCatalogoPropio() {
        UUID revendedorId = UUID.randomUUID();
        RevendedorProducto propio = productoPropio("Producto propio");
        doNothing().when(storefrontService).validarRevendedorPublico(revendedorId);
        when(productoPropioRepository
                .findByRevendedor_IdAndActivoTrueAndStockGreaterThanOrderByNombreAsc(revendedorId, 0))
                .thenReturn(List.of(propio));
        when(costoEnvioService.resolveTarifa("MEDIANO"))
                .thenReturn(new CostoEnvioService.TarifaEnvio("MEDIANO", BigDecimal.ZERO, 5));

        List<PublicCatalogoItemResponse> result = publicCatalogoService.getCatalogo(revendedorId);

        assertEquals(1, result.size());
        assertEquals("Producto propio", result.get(0).getNombrePublico());
        assertEquals("Otros", result.get(0).getCategoriaProducto());
        assertEquals(new BigDecimal("2500"), result.get(0).getMejorPrecioFinalEstimado());
        verify(catalogoService, org.mockito.Mockito.never()).getCatalogoPublico(revendedorId);
        verify(storefrontService).validarRevendedorPublico(revendedorId);
    }

    @Test
    void detallePublicoExponeProductoPropio() {
        UUID revendedorId = UUID.randomUUID();
        RevendedorProducto propio = productoPropio("Producto propio");
        doNothing().when(storefrontService).validarRevendedorPublico(revendedorId);
        when(productoPropioRepository.findByIdAndRevendedor_Id(propio.getId(), revendedorId))
                .thenReturn(java.util.Optional.of(propio));
        when(pspConfigService.getSeguroTransporteFactor()).thenReturn(new BigDecimal("0.01"));
        when(costoEnvioService.resolveTarifa("MEDIANO"))
                .thenReturn(new CostoEnvioService.TarifaEnvio("MEDIANO", BigDecimal.ZERO, 5));

        PublicProductoDetalleResponse result = publicCatalogoService.getProductoDetalle(propio.getId(), revendedorId);

        assertEquals(propio.getId(), result.getProductoId());
        assertEquals("Descripcion propia", result.getDescripcion());
        assertEquals(new BigDecimal("25.00"), result.getSeguroTransporteEstimado());
        verify(storefrontService).validarRevendedorPublico(revendedorId);
    }

    @Test
    void revendedorNoDisponiblePropagaNotFound() {
        UUID revendedorId = UUID.randomUUID();
        doThrow(new ResourceNotFoundException("Storefront no disponible para host: " + revendedorId))
                .when(storefrontService).validarRevendedorPublico(revendedorId);

        assertThrows(ResourceNotFoundException.class, () -> publicCatalogoService.getCatalogo(revendedorId));
    }

    @Test
    void productoNoVisiblePropagaNotFound() {
        UUID revendedorId = UUID.randomUUID();
        UUID productoCanonicoId = UUID.randomUUID();
        doNothing().when(storefrontService).validarRevendedorPublico(revendedorId);
        when(productoPropioRepository.findByIdAndRevendedor_Id(productoCanonicoId, revendedorId))
                .thenReturn(java.util.Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> publicCatalogoService.getProductoDetalle(productoCanonicoId, revendedorId));
    }

    @Test
    void sincronizacionPausadaExponeExclusivamenteProductosPropios() {
        UUID revendedorId = UUID.randomUUID();
        RevendedorProducto propio = productoPropio("Producto propio");

        doNothing().when(storefrontService).validarRevendedorPublico(revendedorId);
        when(productoPropioRepository
                .findByRevendedor_IdAndActivoTrueAndStockGreaterThanOrderByNombreAsc(revendedorId, 0))
                .thenReturn(List.of(propio));
        when(costoEnvioService.resolveTarifa("MEDIANO"))
                .thenReturn(new CostoEnvioService.TarifaEnvio("MEDIANO", BigDecimal.ZERO, 5));

        List<PublicCatalogoItemResponse> result = publicCatalogoService.getCatalogo(revendedorId);

        assertEquals(1, result.size());
        assertEquals("PROPIO_REVENDEDOR", result.get(0).getOrigen());
        assertEquals(propio.getId(), result.get(0).getProductoId());
        verify(catalogoService, org.mockito.Mockito.never()).getCatalogoPublico(revendedorId);
    }

    @Test
    void catalogoIndependienteNoPublicaCategoriaLogisticaNiModificaImportes() {
        UUID revendedorId = UUID.randomUUID();
        RevendedorProducto producto = productoPropio("Sin categoría comercial");
        when(modoCatalogo.activo(revendedorId)).thenReturn(true);
        when(catalogoIndependiente.listado(revendedorId)).thenReturn(List.of(
                new CatalogoPublicoService.Publicacion(producto, new BigDecimal("123456.78"), "Coordinar", null, null)));
        var respuesta = publicCatalogoService.getCatalogo(revendedorId).get(0);
        assertEquals("Otros", respuesta.getCategoriaProducto());
        assertEquals("123456.78", respuesta.getPrecioPublicoArs());
        assertEquals("MEDIANO", producto.getCategoriaPaquete());
        org.mockito.Mockito.verifyNoInteractions(costoEnvioService);
    }

    @Test
    void catalogoIndependienteConservaCategoriaComercialConfigurada() {
        UUID revendedorId = UUID.randomUUID();
        RevendedorProducto producto = productoPropio("Con categoría comercial");
        var categoria = new ar.com.mercadodigital.backend.entity.CategoriaProducto();
        categoria.setNombre("Telefonía");
        producto.setCategoriaProducto(categoria);
        when(modoCatalogo.activo(revendedorId)).thenReturn(true);
        when(catalogoIndependiente.listado(revendedorId)).thenReturn(List.of(
                new CatalogoPublicoService.Publicacion(producto, new BigDecimal("2500.00"), null, null, null)));
        assertEquals("Telefonía", publicCatalogoService.getCatalogo(revendedorId).get(0).getCategoriaProducto());
    }

    private RevendedorProducto productoPropio(String nombre) {
        RevendedorProducto propio = new RevendedorProducto();
        propio.setId(UUID.randomUUID());
        propio.setNombre(nombre);
        propio.setDescripcion("Descripcion propia");
        propio.setPrecioVenta(new BigDecimal("2500"));
        propio.setStock(3);
        propio.setCategoriaPaquete("MEDIANO");
        propio.setActivo(true);
        return propio;
    }

    @Test
    void financiacionDelListadoUsaMismoCalculoQueLaFichaSinConsultaPorTarjeta() {
        var tienda = UUID.randomUUID(); var sf = new ar.com.mercadodigital.backend.entity.RevendedorStorefront();
        var config = new ar.com.mercadodigital.backend.entity.StorefrontFinanciacion(); config.setStorefront(sf); config.setHabilitada(true);
        var plan = new ar.com.mercadodigital.backend.entity.StorefrontFinanciacion.Plan(); plan.setId(UUID.randomUUID());
        plan.setNombre("Cuotas Mega"); plan.setCuotas(6); plan.setRecargoPorcentaje(new BigDecimal("27")); plan.setActivo(true); plan.setDestacado(true);
        config.getPlanes().add(plan);
        when(modoCatalogo.activo(tienda)).thenReturn(true);
        when(financiaciones.findByStorefront_Revendedor_Id(tienda)).thenReturn(java.util.Optional.of(config));
        when(catalogoIndependiente.listado(tienda)).thenReturn(List.of(
                new CatalogoPublicoService.Publicacion(productoPropio("A"), new BigDecimal("100000.00"), null, null, null),
                new CatalogoPublicoService.Publicacion(productoPropio("B"), new BigDecimal("120000.00"), null, null, null)));
        var lista = publicCatalogoService.getCatalogo(tienda);
        assertEquals("21166.67", lista.get(0).getFinanciacionDestacada().valorCuotaArs());
        assertEquals(financiacionCalculator.calcular(new BigDecimal("120000.00"), config).planes().get(0).valorCuotaArs(),
                lista.get(1).getFinanciacionDestacada().valorCuotaArs());
        verify(financiaciones).findByStorefront_Revendedor_Id(tienda);
        org.mockito.Mockito.verify(catalogoIndependiente, org.mockito.Mockito.never()).detalle(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any());
        plan.setRecargoPorcentaje(new BigDecimal("99999.99"));
        when(catalogoIndependiente.listado(tienda)).thenReturn(List.of(new CatalogoPublicoService.Publicacion(
                productoPropio("Importe alto"), new BigDecimal("99999999999999999.99"), null, null, null)));
        org.junit.jupiter.api.Assertions.assertNull(publicCatalogoService.getCatalogo(tienda).get(0).getFinanciacionDestacada());
        config.setHabilitada(false);
        org.junit.jupiter.api.Assertions.assertNull(publicCatalogoService.getCatalogo(tienda).get(0).getFinanciacionDestacada());
    }

    @Test
    void detallePublicoConservaLosDosExtremosDelPlazoAutorizado() {
        UUID tienda = UUID.randomUUID(); var producto = productoPropio("Entrega de 3 a 5 días");
        when(modoCatalogo.activo(tienda)).thenReturn(true);
        when(catalogoIndependiente.detalle(tienda, producto.getId())).thenReturn(
                new CatalogoPublicoService.Publicacion(producto, new BigDecimal("1000.00"), "Cobertura local", 3, 5));
        var detalle = publicCatalogoService.getProductoDetalle(producto.getId(), tienda);
        assertEquals(3, detalle.getPlazoEntregaDias()); assertEquals(5, detalle.getPlazoEntregaHastaDias());
    }
}
