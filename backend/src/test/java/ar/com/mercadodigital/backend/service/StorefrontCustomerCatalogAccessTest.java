package ar.com.mercadodigital.backend.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import ar.com.mercadodigital.backend.dto.request.StorefrontClientePerfilRequest;
import ar.com.mercadodigital.backend.dto.response.StorefrontResponse;
import ar.com.mercadodigital.backend.entity.Usuario;
import ar.com.mercadodigital.backend.repository.*;
import ar.com.mercadodigital.backend.security.JwtService;

class StorefrontCustomerCatalogAccessTest {
    @Test void tokenAnteriorNoPermiteLeerNiEditarCuentaEnCatalogo() {
        var storefront = mock(StorefrontService.class);
        var tracking = mock(PublicPedidoTrackingService.class);
        var users = mock(UsuarioRepository.class);
        var relations = mock(ClienteRevendedorRepository.class);
        var orders = mock(PedidoRepository.class);
        var service = new StorefrontClienteCuentaService(storefront, tracking, users, relations, orders);
        when(storefront.resolverPorHost("tienda.test")).thenReturn(StorefrontResponse.builder().modoCatalogo(true).build());
        assertThrows(AccessDeniedException.class, () -> service.obtenerPerfil("tienda.test", "cliente@test.com"));
        assertThrows(AccessDeniedException.class, () -> service.listarPedidos("tienda.test", "cliente@test.com"));
        var request = new StorefrontClientePerfilRequest(); request.setStorefrontHost("tienda.test");
        assertThrows(AccessDeniedException.class, () -> service.actualizarPerfil(request, "cliente@test.com"));
        verifyNoInteractions(users, relations, orders, tracking);
    }

    @Test void asesorDesactivadoPierdeValidezSinEsperarVencimientoDelJwt() {
        var users = mock(UsuarioRepository.class);
        var advisors = mock(AsesorVentaRepository.class);
        var auth = mock(AuthService.class);
        var policy = new StorefrontTokenPolicy(users, advisors, auth);
        var user = new Usuario(); user.setId(UUID.randomUUID()); user.setEmail("asesor@test.com"); user.setActivo(true);
        var claims = new JwtService.ClaimsJwt(user.getId(), user.getEmail(), List.of("ASESOR_VENTA", "CLIENTE"));
        when(users.findById(user.getId())).thenReturn(Optional.of(user));
        when(auth.resolverRoles(user)).thenReturn(List.of("ASESOR_VENTA", "CLIENTE"));
        when(advisors.existsByUsuario_IdAndActivoTrue(user.getId())).thenReturn(true);
        assertTrue(policy.asesorVigente(claims));
        when(advisors.existsByUsuario_IdAndActivoTrue(user.getId())).thenReturn(false);
        assertFalse(policy.asesorVigente(claims));
        user.setActivo(false);
        assertFalse(policy.asesorVigente(claims));
    }
}
