package ar.com.mercadodigital.backend.service;

import static ar.com.mercadodigital.backend.dto.FinanciacionAdminDto.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.core.context.SecurityContextHolder;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import ar.com.mercadodigital.backend.entity.*;
import ar.com.mercadodigital.backend.repository.*;
import ar.com.mercadodigital.backend.exception.*;
import ar.com.mercadodigital.backend.dto.response.PublicFinanciacionResponse;
import lombok.RequiredArgsConstructor;

@Service @RequiredArgsConstructor
@Transactional(readOnly = true)
public class StorefrontFinanciacionService {
    private final RevendedorOwnershipService ownership;
    private final RevendedorStorefrontRepository storefronts;
    private final StorefrontFinanciacionRepository configuraciones;
    private final CatalogoPublicoService catalogo;
    private final FinanciacionCalculator calculator;
    private final AuditoriaEventoRepository auditoria;
    private final ObjectMapper json;

    public Config configuracion(UUID tienda) {
        return actual(tienda(tienda, false));
    }

    public Preview preview(UUID tienda, Input input) {
        return preview(tienda, tienda(tienda, false), input);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Config guardar(UUID tienda, Input input) {
        // El mismo bloqueo que dólar/envíos serializa incluso el primer guardado.
        var sf = tienda(tienda, true);
        var antes = actual(sf);
        validarVersion(input, antes);
        var planes = normalizados(input);
        // Compatibilidad con formularios anteriores durante el despliegue. El guardado
        // directo no requiere producto ni calcula importes que no se van a persistir.
        if (input.previewToken() != null && !input.previewToken().isBlank()
                && !preview(tienda, sf, input).token().equals(input.previewToken())) {
            throw new OperacionEnConflictoException("Revisá nuevamente la vista previa: los valores o el precio del producto cambiaron.");
        }
        var entidad = configuraciones.findByStorefront_Id(sf.getId()).orElseGet(StorefrontFinanciacion::new);
        entidad.setStorefront(sf);
        entidad.setHabilitada(input.habilitada());
        entidad.setCondiciones(texto(input.condiciones()));
        entidad.getPlanes().clear();
        for (var plan : planes) {
            var nuevo = new StorefrontFinanciacion.Plan();
            nuevo.setId(plan.id()); nuevo.setNombre(plan.nombre()); nuevo.setCuotas(plan.cuotas());
            nuevo.setRecargoPorcentaje(plan.recargoPorcentaje()); nuevo.setActivo(plan.activo()); nuevo.setDestacado(plan.destacado());
            entidad.getPlanes().add(nuevo);
        }
        var respuesta = response(configuraciones.saveAndFlush(entidad));
        var evento = new AuditoriaEvento(); evento.setTipoEvento("STOREFRONT_FINANCIACION"); evento.setReferenciaId(sf.getId());
        var auth = SecurityContextHolder.getContext().getAuthentication();
        try {
            evento.setPayloadJson(json.writeValueAsString(Map.of("tiendaId", tienda,
                    "actor", auth == null ? "sin-contexto" : auth.getName(), "anterior", antes, "nuevo", respuesta)));
        } catch (JsonProcessingException ex) { throw new IllegalStateException("No se pudo registrar el cambio", ex); }
        auditoria.save(evento);
        return respuesta;
    }

    public PublicFinanciacionResponse publica(UUID tienda, UUID producto) {
        var sf = storefronts.findByRevendedor_Id(tienda)
                .orElseThrow(() -> new ResourceNotFoundException("Tienda no disponible."));
        // Valida publicación y pertenencia del producto incluso si la financiación está apagada.
        var publicacion = catalogo.detalle(tienda, producto);
        var config = actual(sf);
        return calculator.calcular(publicacion.precioArs(), config.habilitada(), config.condiciones(), config.planes());
    }

    private Preview preview(UUID tienda, RevendedorStorefront sf, Input input) {
        var config = actual(sf);
        validarVersion(input, config);
        var planes = normalizados(input);
        var producto = input.productoId() == null ? null : catalogo.detalle(tienda, input.productoId());
        var precio = producto == null ? null : producto.precioArs();
        var calculado = calculator.calcular(precio, input.habilitada(), texto(input.condiciones()), planes);
        // Vincula borrador, versión, producto y precio exactos. No persiste importes derivados.
        String token = hash(Arrays.asList(sf.getId(), config.version(), input.habilitada(), texto(input.condiciones()),
                planes, input.productoId(), precio, calculado));
        return new Preview(input.productoId(), producto == null ? null : producto.producto().getNombre(),
                precio == null ? null : precio.toPlainString(), calculado, token);
    }

    private void validarVersion(Input input, Config config) {
        if (input.version() == null || config.version() != input.version()) throw new OperacionEnConflictoException(
                "La financiación cambió en otra sesión. Recargá la configuración antes de guardar.");
    }

    private List<Plan> normalizados(Input input) {
        if (input.planes() == null || input.planes().size() > 30) throw new BadRequestException("Podés configurar hasta 30 planes.");
        Set<UUID> ids = new HashSet<>();
        int destacados = 0;
        for (var p : input.planes()) {
            if (p == null || p.id() == null || !ids.add(p.id())) throw new BadRequestException("Cada plan debe tener un identificador único.");
            if (p.destacado() && !p.activo()) throw new BadRequestException("Solo podés destacar un plan activo.");
            if (p.destacado()) destacados++;
        }
        if (destacados > 1) throw new BadRequestException("Elegí un único plan destacado.");
        return input.planes().stream().map(p -> new Plan(p.id(), texto(p.nombre()), p.cuotas(),
                p.recargoPorcentaje().setScale(2), p.activo(), p.destacado())).toList();
    }

    private Config actual(RevendedorStorefront sf) {
        return configuraciones.findByStorefront_Id(sf.getId()).map(this::response)
                .orElseGet(() -> new Config(false, null, -1, List.of()));
    }

    private Config response(StorefrontFinanciacion c) {
        return new Config(c.isHabilitada(), c.getCondiciones(), c.getVersion(), c.getPlanes().stream()
                .map(p -> new Plan(p.getId(), p.getNombre(), p.getCuotas(), p.getRecargoPorcentaje(), p.isActivo(), p.isDestacado())).toList());
    }

    private RevendedorStorefront tienda(UUID id, boolean lock) {
        ownership.validarOwnership(id);
        return (lock ? storefronts.findForCatalogoUpdate(id) : storefronts.findByRevendedor_Id(id))
                .orElseThrow(() -> new ResourceNotFoundException("La tienda no tiene storefront configurado."));
    }
    private String texto(String s) { return s == null || s.isBlank() ? null : s.trim(); }
    private String hash(Object value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json.writeValueAsString(value).getBytes(StandardCharsets.UTF_8))); }
        catch (JsonProcessingException | NoSuchAlgorithmException ex) { throw new IllegalStateException("No se pudo generar la vista previa", ex); }
    }
}
