package ar.com.mercadodigital.backend.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static ar.com.mercadodigital.backend.dto.FinanciacionAdminDto.*;
import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import com.fasterxml.jackson.databind.ObjectMapper;
import ar.com.mercadodigital.backend.entity.*;
import ar.com.mercadodigital.backend.repository.*;
import ar.com.mercadodigital.backend.exception.*;

class StorefrontFinanciacionServiceTest {
    UUID tienda = UUID.randomUUID(), producto = UUID.randomUUID();
    RevendedorOwnershipService ownership = mock(RevendedorOwnershipService.class);
    RevendedorStorefrontRepository storefronts = mock(RevendedorStorefrontRepository.class);
    StorefrontFinanciacionRepository configs = mock(StorefrontFinanciacionRepository.class);
    CatalogoPublicoService catalogo = mock(CatalogoPublicoService.class);
    AuditoriaEventoRepository auditoria = mock(AuditoriaEventoRepository.class);
    StorefrontFinanciacionService service = new StorefrontFinanciacionService(ownership, storefronts, configs,
            catalogo, new FinanciacionCalculator(), auditoria, new ObjectMapper());
    RevendedorStorefront sf;
    Plan plan = new Plan(UUID.randomUUID(), "Zeta", 3, new BigDecimal("15"), true, true);
    @BeforeEach void setup() {
        sf = new RevendedorStorefront(); sf.setId(UUID.randomUUID());
        when(storefronts.findByRevendedor_Id(tienda)).thenReturn(Optional.of(sf));
        when(storefronts.findForCatalogoUpdate(tienda)).thenReturn(Optional.of(sf));
        when(configs.findByStorefront_Id(sf.getId())).thenReturn(Optional.empty());
        var p = new RevendedorProducto(); p.setNombre("Cafetera");
        when(catalogo.detalle(tienda, producto)).thenReturn(new CatalogoPublicoService.Publicacion(p, new BigDecimal("100.00"), null, null, null));
    }
    Input input(boolean enabled, List<Plan> planes, String token) { return new Input(enabled, "Visa", -1L, planes, producto, token); }
    @Test void tiendaNuevaComienzaDesactivadaYNoCreaDatosAlLeer() {
        var c = service.configuracion(tienda);
        assertFalse(c.habilitada()); assertEquals(-1, c.version()); assertTrue(c.planes().isEmpty());
        verify(configs, never()).saveAndFlush(any());
    }
    @Test void exigeOwnershipEnLecturaPreviewYGuardado() {
        doThrow(new AccessDeniedException("Otra tienda")).when(ownership).validarOwnership(tienda);
        assertThrows(AccessDeniedException.class, () -> service.configuracion(tienda));
        assertThrows(AccessDeniedException.class, () -> service.preview(tienda, input(true, List.of(plan), null)));
        assertThrows(AccessDeniedException.class, () -> service.guardar(tienda, input(true, List.of(plan), null)));
        verifyNoInteractions(configs, catalogo);
    }
    @Test void previewNoAceptaProductoDeOtraTienda() {
        when(catalogo.detalle(tienda, producto)).thenThrow(new ResourceNotFoundException("Otra tienda"));
        assertThrows(ResourceNotFoundException.class, () -> service.preview(tienda, input(true, List.of(plan), null)));
        verify(configs, never()).saveAndFlush(any());
    }
    @Test void tokenVinculaBorradorYPrecioActualYVersion() {
        var token = service.preview(tienda, input(true, List.of(plan), null)).token();
        assertThrows(OperacionEnConflictoException.class, () -> service.guardar(tienda, input(false, List.of(plan), token)));
        var p = new RevendedorProducto(); p.setNombre("Cafetera");
        when(catalogo.detalle(tienda, producto)).thenReturn(new CatalogoPublicoService.Publicacion(p, new BigDecimal("101.00"), null, null, null));
        assertThrows(OperacionEnConflictoException.class, () -> service.guardar(tienda, input(true, List.of(plan), token)));
        var existente = new StorefrontFinanciacion(); existente.setVersion(3);
        when(configs.findByStorefront_Id(sf.getId())).thenReturn(Optional.of(existente));
        assertThrows(OperacionEnConflictoException.class, () -> service.preview(tienda, input(true, List.of(plan), null)));
        verify(configs, never()).saveAndFlush(any());
    }
    @Test void guardaDesactivadaConPlanesOSinPlanesYRegistraAuditoria() {
        when(configs.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
        var token = service.preview(tienda, input(false, List.of(plan), null)).token();
        var c = service.guardar(tienda, input(false, List.of(plan), token));
        assertFalse(c.habilitada()); assertEquals(1, c.planes().size());
        verify(auditoria).save(any());
        var vacio = new Input(false, null, -1L, List.of(), null, null);
        var preview = service.preview(tienda, vacio);
        assertTrue(service.guardar(tienda, new Input(false, null, -1L, List.of(), null, preview.token())).planes().isEmpty());
    }
    @Test void rechazaMultiplesDestacadosODestacadoInactivo() {
        var otro = new Plan(UUID.randomUUID(), "Mega", 3, BigDecimal.ZERO, true, true);
        assertThrows(BadRequestException.class, () -> service.preview(tienda, input(true, List.of(plan, otro), null)));
        var inactivo = new Plan(plan.id(), "Zeta", 3, BigDecimal.ZERO, false, true);
        assertThrows(BadRequestException.class, () -> service.preview(tienda, input(true, List.of(inactivo), null)));
    }
    @Test void publicaUsaStorefrontResueltoYRevalidaProductoAunqueEsteApagada() {
        assertTrue(service.publica(tienda, producto).planes().isEmpty());
        verify(configs).findByStorefront_Id(sf.getId()); verify(catalogo).detalle(tienda, producto);
    }
    @Test void guardaDirectamenteSinProductoNiTokenInclusoConPrecioCambiado() {
        when(configs.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
        var otro = new Plan(UUID.randomUUID(), "Mega", 3, BigDecimal.ZERO, true, false);
        var c = service.guardar(tienda, new Input(true, "Visa", -1L, List.of(plan, otro), null, null));
        assertEquals(2, c.planes().size());
        assertEquals(new BigDecimal("15.00"), c.planes().get(0).recargoPorcentaje());
        verify(catalogo, never()).detalle(any(), any());
        verify(auditoria).save(any());
    }
    @Test void guardadoDirectoRechazaVersionAnteriorYMultiplesDestacados() {
        var existente = new StorefrontFinanciacion(); existente.setVersion(2);
        when(configs.findByStorefront_Id(sf.getId())).thenReturn(Optional.of(existente));
        assertThrows(OperacionEnConflictoException.class, () -> service.guardar(tienda,
                new Input(true, null, 1L, List.of(plan), null, null)));
        var otro = new Plan(UUID.randomUUID(), "Mega", 3, BigDecimal.ZERO, true, true);
        assertThrows(BadRequestException.class, () -> service.guardar(tienda,
                new Input(true, null, 2L, List.of(plan, otro), null, null)));
        verify(configs, never()).saveAndFlush(any());
    }
    @Test void desactivarDirectamenteConservaPlanes() {
        when(configs.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
        var c = service.guardar(tienda, new Input(false, null, -1L, List.of(plan), null, null));
        assertFalse(c.habilitada()); assertEquals(1, c.planes().size());
        verify(catalogo, never()).detalle(any(), any());
    }
}
