package ar.com.mercadodigital.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import ar.com.mercadodigital.backend.dto.response.StorefrontResponse;
import ar.com.mercadodigital.backend.entity.Revendedor;
import ar.com.mercadodigital.backend.entity.RevendedorStorefront;
import ar.com.mercadodigital.backend.entity.TipoStorefront;
import ar.com.mercadodigital.backend.exception.BadRequestException;
import ar.com.mercadodigital.backend.exception.ResourceNotFoundException;
import ar.com.mercadodigital.backend.repository.RevendedorRepository;
import ar.com.mercadodigital.backend.repository.RevendedorStorefrontRepository;

@ExtendWith(MockitoExtension.class)
class StorefrontServiceTest {
    @org.mockito.Spy private com.fasterxml.jackson.databind.ObjectMapper objectMapper = new com.fasterxml.jackson.databind.ObjectMapper();
    @Mock private CatalogoModoService modoCatalogo;

    @Mock
    private RevendedorRepository revendedorRepository;

    @Mock
    private RevendedorStorefrontRepository revendedorStorefrontRepository;

    @Mock
    private RevendedorMercadoPagoService revendedorMercadoPagoService;
    @Mock
    private PspConfigService pspConfigService;

    @InjectMocks
    private StorefrontService storefrontService;

    @Test
    void direccionYMapaSoloSeExponenConConsentimientoYDatosValidos() {
        var revendedor = new Revendedor(); revendedor.setId(UUID.randomUUID()); revendedor.setActivo(true);
        var sf = new RevendedorStorefront(); sf.setRevendedor(revendedor); sf.setPublicada(true);
        sf.setDireccionComercial("Calle privada 123, Reconquista");
        sf.setMapaEmbedUrl("https://www.google.com/maps/embed?pb=!1m18!2m3");
        when(revendedorStorefrontRepository.findByDominioPublicoIgnoreCase("tienda.test.invalid")).thenReturn(Optional.of(sf));
        when(revendedorStorefrontRepository.findByRevendedor_Id(revendedor.getId())).thenReturn(Optional.of(sf));
        var oculta = storefrontService.resolverPorHost("tienda.test.invalid");
        org.junit.jupiter.api.Assertions.assertNull(oculta.getDireccionComercial());
        org.junit.jupiter.api.Assertions.assertNull(oculta.getMapaEmbedUrl());
        assertEquals(sf.getDireccionComercial(), storefrontService.getContenidoRevendedor(revendedor.getId()).getDireccionComercial());
        assertEquals(sf.getMapaEmbedUrl(), storefrontService.getContenidoRevendedor(revendedor.getId()).getMapaEmbedUrl());
        sf.setPublicarUbicacion(true);
        assertEquals(sf.getMapaEmbedUrl(), storefrontService.resolverPorHost("tienda.test.invalid").getMapaEmbedUrl());
        assertEquals(sf.getDireccionComercial(), storefrontService.resolverPorHost("tienda.test.invalid").getDireccionComercial());
        sf.setPublicarUbicacion(false);
        org.junit.jupiter.api.Assertions.assertNull(storefrontService.resolverPorHost("tienda.test.invalid").getDireccionComercial());
        assertEquals("Calle privada 123, Reconquista", sf.getDireccionComercial());
    }

    @Test
    void mapaNoAdmiteHostsSimilaresCredencialesHtmlNiProtocolosAjenos() {
        for (String invalid : java.util.List.of("https://www.google.com.evil.invalid/maps/embed?pb=x",
                "http://www.google.com/maps/embed?pb=x", "https://evil.invalid@www.google.com/maps/embed?pb=x",
                "https://www.google.com/maps/search?q=x", "https://maps.app.goo.gl/example",
                "<iframe src='https://www.google.com/maps/embed?pb=x'></iframe>",
                "https://www.google.com:8443/maps/embed?pb=x")) {
            assertThrows(BadRequestException.class, () -> StorefrontUbicacion.normalizarMapa(invalid));
        }
    }

    @Test
    void resuelveStorefrontPublicadoPorHost() {
        UUID revendedorId = UUID.randomUUID();
        Revendedor revendedor = new Revendedor();
        revendedor.setId(revendedorId);
        revendedor.setDominio("mitienda.com");
        revendedor.setActivo(true);

        RevendedorStorefront storefront = new RevendedorStorefront();
        storefront.setRevendedor(revendedor);
        storefront.setNombreComercial("Mi Tienda");
        storefront.setLogoUrl("https://cdn/logo.png");
        storefront.setPublicada(true);

        when(revendedorRepository.findByDominioIgnoreCase("mitienda.com")).thenReturn(Optional.of(revendedor));
        when(revendedorStorefrontRepository.findByRevendedor_Id(revendedorId)).thenReturn(Optional.of(storefront));

        StorefrontResponse response = storefrontService.resolverPorHost("https://MiTienda.com:443/catalogo");

        assertEquals(revendedorId, response.getRevendedorId());
        assertEquals("mitienda.com", response.getDominio());
        assertEquals("Mi Tienda", response.getNombreComercial());
        assertEquals("https://cdn/logo.png", response.getLogoUrl());
    }

    @Test
    void resuelveStorefrontPorDominioAlternativoSinWww() {
        UUID revendedorId = UUID.randomUUID();
        Revendedor revendedor = new Revendedor();
        revendedor.setId(revendedorId);
        revendedor.setActivo(true);

        RevendedorStorefront storefront = new RevendedorStorefront();
        storefront.setRevendedor(revendedor);
        storefront.setTipoStorefront(TipoStorefront.REVENDEDOR);
        storefront.setDominioPublico("www.infonel.com.ar");
        storefront.setNombreComercial("INFONEL");
        storefront.setPublicada(true);

        when(revendedorStorefrontRepository.findByDominioPublicoIgnoreCase("infonel.com.ar"))
                .thenReturn(Optional.empty());
        when(revendedorStorefrontRepository.findByDominioPublicoIgnoreCase("www.infonel.com.ar"))
                .thenReturn(Optional.of(storefront));

        StorefrontResponse response = storefrontService.resolverPorHost("infonel.com.ar");

        assertEquals("INFONEL", response.getNombreComercial());
        assertEquals("www.infonel.com.ar", response.getDominio());
    }

    @Test
    void dominioInexistenteDevuelveNotFound() {
        when(revendedorRepository.findByDominioIgnoreCase("inexistente.com")).thenReturn(Optional.empty());

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class,
                () -> storefrontService.resolverPorHost("inexistente.com"));

        assertEquals("Storefront no disponible para host: inexistente.com", ex.getMessage());
    }

    @Test
    void storefrontNoPublicadoDevuelveNotFound() {
        UUID revendedorId = UUID.randomUUID();
        Revendedor revendedor = new Revendedor();
        revendedor.setId(revendedorId);
        revendedor.setDominio("mitienda.com");
        revendedor.setActivo(true);

        RevendedorStorefront storefront = new RevendedorStorefront();
        storefront.setRevendedor(revendedor);
        storefront.setNombreComercial("Mi Tienda");
        storefront.setPublicada(false);

        when(revendedorRepository.findByDominioIgnoreCase("mitienda.com")).thenReturn(Optional.of(revendedor));
        when(revendedorStorefrontRepository.findByRevendedor_Id(revendedorId)).thenReturn(Optional.of(storefront));

        assertThrows(ResourceNotFoundException.class, () -> storefrontService.resolverPorHost("mitienda.com"));
    }

    @Test
    void revendedorInactivoDevuelveNotFound() {
        Revendedor revendedor = new Revendedor();
        revendedor.setId(UUID.randomUUID());
        revendedor.setDominio("mitienda.com");
        revendedor.setActivo(false);

        when(revendedorRepository.findByDominioIgnoreCase("mitienda.com")).thenReturn(Optional.of(revendedor));

        assertThrows(ResourceNotFoundException.class, () -> storefrontService.resolverPorHost("mitienda.com"));
    }

    @Test
    void hostVacioDevuelveBadRequest() {
        BadRequestException ex = assertThrows(BadRequestException.class,
                () -> storefrontService.resolverPorHost("   "));

        assertEquals("host es obligatorio", ex.getMessage());
    }
}
