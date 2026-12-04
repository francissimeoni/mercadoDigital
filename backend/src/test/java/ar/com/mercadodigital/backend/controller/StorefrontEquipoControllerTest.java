package ar.com.mercadodigital.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import ar.com.mercadodigital.backend.config.SecurityConfig;
import ar.com.mercadodigital.backend.security.JwtFilter;
import ar.com.mercadodigital.backend.security.JwtService;
import ar.com.mercadodigital.backend.service.StorefrontEquipoService;
import ar.com.mercadodigital.backend.service.StorefrontTokenPolicy;

@WebMvcTest(controllers = StorefrontEquipoController.class, properties = { "app.security.enabled=true", "app.security.jwt-secret=test-secret" })
@Import({ SecurityConfig.class, JwtFilter.class, JwtService.class })
class StorefrontEquipoControllerTest {
    @Autowired MockMvc mvc;
    @Autowired JwtService jwt;
    @MockBean StorefrontEquipoService service;
    @MockBean StorefrontTokenPolicy tokenPolicy;
    private String token(String role) { return "Bearer " + jwt.generarToken(UUID.randomUUID(), "cuenta@test.com", List.of(role)); }

    @Test void visitanteYClienteNoAcceden() throws Exception {
        mvc.perform(get("/equipo/storefront/sesion?storefrontHost=tienda.test")).andExpect(status().isForbidden());
        mvc.perform(get("/equipo/storefront/sesion?storefrontHost=tienda.test").header("Authorization", token("CLIENTE"))).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }
    @Test void asesorActivoAccedePeroNoModificaRecursosDelPropietario() throws Exception {
        when(tokenPolicy.asesorVigente(any())).thenReturn(true);
        String token = token("ASESOR_VENTA");
        mvc.perform(get("/equipo/storefront/sesion?storefrontHost=tienda.test").header("Authorization", token)).andExpect(status().isOk());
        String base = "/revendedores/" + UUID.randomUUID();
        for (String suffix : List.of("/catalogo-config", "/catalogo-config/entrega", "/financiacion", "/productos-propios", "/storefront/contenido", "/asesores")) {
            mvc.perform(put(base + suffix).header("Authorization", token).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
        }
    }
    @Test void tokenAnteriorDeAsesorDesactivadoYaNoAutoriza() throws Exception {
        when(tokenPolicy.asesorVigente(any())).thenReturn(false);
        mvc.perform(get("/equipo/storefront/sesion?storefrontHost=tienda.test").header("Authorization", token("ASESOR_VENTA"))).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }
    @Test void validaSeleccionSinAceptarIdentidadEnElCuerpo() throws Exception {
        when(tokenPolicy.asesorVigente(any())).thenReturn(true);
        mvc.perform(post("/equipo/storefront/compartir").header("Authorization", token("ASESOR_VENTA"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"storefrontHost\":\"tienda.test\",\"productos\":[]}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(service);
    }
}
