package ar.com.mercadodigital.backend.controller;

import java.util.List;
import java.util.UUID;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import ar.com.mercadodigital.backend.service.StorefrontEquipoService;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/equipo/storefront")
public class StorefrontEquipoController {
    private final StorefrontEquipoService service;
    public record Compartir(@NotBlank String storefrontHost, @NotNull @Size(min = 1, max = 20) List<@NotNull UUID> productos) { }

    @GetMapping("/sesion")
    public StorefrontEquipoService.Sesion sesion(@RequestParam String storefrontHost, Authentication authentication) {
        return service.sesion(storefrontHost, authentication);
    }

    @PostMapping("/compartir")
    public StorefrontEquipoService.Enlace compartir(@Valid @RequestBody Compartir input, Authentication authentication) {
        return service.compartir(input.storefrontHost(), input.productos(), authentication);
    }
}
