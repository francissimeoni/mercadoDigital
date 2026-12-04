package ar.com.mercadodigital.backend.controller;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import ar.com.mercadodigital.backend.config.SecurityConfig;
import ar.com.mercadodigital.backend.security.*;
import ar.com.mercadodigital.backend.service.StorefrontFinanciacionService;

@WebMvcTest(controllers = StorefrontFinanciacionController.class, properties = {
        "app.security.enabled=true", "app.security.jwt-secret=financiacion-local-test-only"})
@Import({SecurityConfig.class, JwtFilter.class, JwtService.class})
class StorefrontFinanciacionControllerTest {
    @org.springframework.boot.test.mock.mockito.MockBean
    private ar.com.mercadodigital.backend.service.StorefrontTokenPolicy tokenPolicy;

    @Autowired MockMvc mvc;
    @Autowired JwtService jwt;
    @MockBean StorefrontFinanciacionService service;
    String path = "/revendedores/" + UUID.randomUUID() + "/catalogo-config/financiacion";
    String token(String role) { return "Bearer " + jwt.generarToken(UUID.randomUUID(), "local@test.invalid", List.of(role)); }
    @Test void anonimoYOtroRolNoAcceden() throws Exception {
        mvc.perform(get(path)).andExpect(status().isForbidden());
        mvc.perform(get(path).header("Authorization", token("PROVEEDOR"))).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }
    @Test void validaCuotasPorcentajeYNombreAntesDelServicio() throws Exception {
        for (String plan : List.of(
                "{\"cuotas\":0,\"recargoPorcentaje\":\"10\"}",
                "{\"cuotas\":3,\"recargoPorcentaje\":\"-1\"}",
                "{\"cuotas\":3,\"recargoPorcentaje\":\"1.001\"}",
                "{\"cuotas\":3,\"recargoPorcentaje\":\"10\",\"nombre\":\"" + "x".repeat(81) + "\"}")) {
            plan = plan.replaceFirst("\\{", "{\"id\":\"" + UUID.randomUUID() + "\",");
            mvc.perform(put(path).header("Authorization", token("REVENDEDOR"))
                    .contentType(MediaType.APPLICATION_JSON).content("{\"version\":-1,\"planes\":[" + plan + "]}"))
                    .andExpect(status().isBadRequest());
        }
        verifyNoInteractions(service);
    }
    @Test void permitePutSinProductoNiPreviewToken() throws Exception {
        mvc.perform(put(path).header("Authorization", token("REVENDEDOR"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"version\":-1,\"habilitada\":true,\"planes\":[]}"))
                .andExpect(status().isOk());
        verify(service).guardar(any(), argThat(input -> input.productoId() == null && input.previewToken() == null));
    }
}
