package ar.com.mercadodigital.backend.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import ar.com.mercadodigital.backend.dto.response.StorefrontResponse;
import ar.com.mercadodigital.backend.entity.AsesorVenta;
import ar.com.mercadodigital.backend.entity.Usuario;
import ar.com.mercadodigital.backend.entity.StorefrontCredencial;
import ar.com.mercadodigital.backend.repository.*;

@ExtendWith(MockitoExtension.class)
class StorefrontEquipoServiceTest {
    @Mock StorefrontService storefronts;
    @Mock AuthService auth;
    @Mock UsuarioRepository usuarios;
    @Mock AsesorVentaRepository asesores;
    @Mock StorefrontCredencialRepository credenciales;
    @Mock PublicCatalogoService catalogo;
    @InjectMocks StorefrontEquipoService service;
    final UUID tienda = UUID.randomUUID(), producto = UUID.randomUUID();
    Usuario usuario;
    AsesorVenta asesor;

    @BeforeEach void setup() {
        usuario = new Usuario(); usuario.setId(UUID.randomUUID()); usuario.setEmail("asesor@test.com"); usuario.setActivo(true);
        asesor = new AsesorVenta(); asesor.setId(UUID.randomUUID()); asesor.setNombre("Ana"); asesor.setActivo(true);
        when(storefronts.resolverPorHost("tienda.test")).thenReturn(StorefrontResponse.builder().revendedorId(tienda).dominio("tienda.test").modoCatalogo(true).build());
    }
    private UsernamePasswordAuthenticationToken authentication(String... roles) {
        return new UsernamePasswordAuthenticationToken(usuario.getEmail(), null,
                java.util.Arrays.stream(roles).map(SimpleGrantedAuthority::new).toList());
    }
    private void cuenta(String... roles) {
        when(usuarios.findByEmailIgnoreCase(usuario.getEmail())).thenReturn(Optional.of(usuario));
        when(auth.resolverRoles(usuario)).thenReturn(List.of(roles));
    }
    private void asesorActivo() {
        cuenta("ASESOR_VENTA", "CLIENTE");
        when(asesores.findByUsuario_IdAndRevendedor_Id(usuario.getId(), tienda)).thenReturn(Optional.of(asesor));
    }
    @Test void generaEnlaceConLaIdentidadAutenticadaYSoloProductosPublicados() {
        asesorActivo();
        var response = service.compartir("tienda.test", List.of(producto), authentication("ASESOR_VENTA", "CLIENTE"));
        assertEquals("https://tienda.test/api/public/share/producto/" + producto + "?asesorId=" + asesor.getId(), response.url());
        verify(catalogo).getProductoDetalle(producto, tienda);
    }
    @Test void listaConservaMetadataYAsesor() {
        asesorActivo();
        String url = service.compartir("tienda.test", List.of(producto, UUID.randomUUID()), authentication("ASESOR_VENTA")).url();
        assertTrue(url.startsWith("https://tienda.test/api/public/share/lista?"));
        assertTrue(url.contains("asesorId=" + asesor.getId()));
    }
    @Test void rechazaAsesorDesactivadoAunqueTokenSigaVigente() {
        asesorActivo(); asesor.setActivo(false);
        assertThrows(AccessDeniedException.class, () -> service.sesion("tienda.test", authentication("ASESOR_VENTA")));
    }
    @Test void rechazaAsesorDeOtraTienda() {
        cuenta("ASESOR_VENTA");
        assertThrows(AccessDeniedException.class, () -> service.compartir("tienda.test", List.of(producto), authentication("ASESOR_VENTA")));
        verifyNoInteractions(catalogo);
    }
    @Test void rechazaUsuarioInactivo() {
        usuario.setActivo(false);
        when(usuarios.findByEmailIgnoreCase(usuario.getEmail())).thenReturn(Optional.of(usuario));
        assertThrows(AccessDeniedException.class, () -> service.sesion("tienda.test", authentication("ASESOR_VENTA")));
        verifyNoInteractions(auth);
    }
    @Test void noElevaUnTokenDeClienteAunqueUsuarioTengaOtrosRoles() {
        cuenta("ASESOR_VENTA", "CLIENTE");
        assertThrows(AccessDeniedException.class, () -> service.sesion("tienda.test", authentication("CLIENTE")));
    }
    @Test void revendedorConRolClienteConservaAcceso() {
        cuenta("REVENDEDOR", "CLIENTE");
        when(auth.resolveRevendedorId(usuario.getId())).thenReturn(tienda.toString());
        assertNull(service.sesion("tienda.test", authentication("REVENDEDOR", "CLIENTE")).asesorId());
    }
    @Test void revendedorAjenoNoAccede() {
        cuenta("REVENDEDOR");
        when(auth.resolveRevendedorId(usuario.getId())).thenReturn(UUID.randomUUID().toString());
        assertThrows(AccessDeniedException.class, () -> service.sesion("tienda.test", authentication("REVENDEDOR")));
    }
    @Test void credencialDesactivadaNoSeReutiliza() {
        cuenta("ASESOR_VENTA");
        var credencial = new StorefrontCredencial(); credencial.setActivo(false);
        when(credenciales.findByRevendedor_IdAndUsuario_Id(tienda, usuario.getId())).thenReturn(Optional.of(credencial));
        assertThrows(AccessDeniedException.class, () -> service.sesion("tienda.test", authentication("ASESOR_VENTA")));
    }
    @Test void administradorCentralPuedeDarSoporte() {
        cuenta("ADMIN_MD");
        assertNull(service.sesion("tienda.test", authentication("ADMIN_MD")).asesorId());
        verifyNoInteractions(asesores, credenciales);
    }
}
