package ar.com.mercadodigital.backend.controller;

import static ar.com.mercadodigital.backend.dto.FinanciacionAdminDto.*;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;
import ar.com.mercadodigital.backend.service.StorefrontFinanciacionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController @RequiredArgsConstructor
@RequestMapping("/revendedores/{revendedorId}/catalogo-config/financiacion")
public class StorefrontFinanciacionController {
    private final StorefrontFinanciacionService service;
    @GetMapping public Config configuracion(@PathVariable UUID revendedorId) { return service.configuracion(revendedorId); }
    @PostMapping("/vista-previa") public Preview preview(@PathVariable UUID revendedorId, @Valid @RequestBody Input input) { return service.preview(revendedorId, input); }
    @PutMapping public Config guardar(@PathVariable UUID revendedorId, @Valid @RequestBody Input input) { return service.guardar(revendedorId, input); }
}
