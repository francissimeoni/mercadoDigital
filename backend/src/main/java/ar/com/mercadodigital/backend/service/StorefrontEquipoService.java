package ar.com.mercadodigital.backend.service;

import java.util.List;
import java.util.UUID;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;
import ar.com.mercadodigital.backend.repository.AsesorVentaRepository;
import ar.com.mercadodigital.backend.repository.UsuarioRepository;
import ar.com.mercadodigital.backend.repository.StorefrontCredencialRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StorefrontEquipoService {
    private final StorefrontService storefronts;
    private final AuthService auth;
    private final UsuarioRepository usuarios;
    private final AsesorVentaRepository asesores;
    private final StorefrontCredencialRepository credenciales;
    private final PublicCatalogoService catalogo;

    public record Sesion(UUID revendedorId, UUID asesorId, String nombre, String storefrontHost) { }
    public record Enlace(String url) { }

    public Sesion sesion(String host, Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) throw denegado();
        var sf = storefronts.resolverPorHost(host);
        if (!sf.isModoCatalogo() || sf.getRevendedorId() == null) throw denegado();
        var usuario = usuarios.findByEmailIgnoreCase(authentication.getName())
                .filter(u -> u.isActivo()).orElseThrow(this::denegado);
        var roles = auth.resolverRoles(usuario);
        var otorgados = authentication.getAuthorities().stream().map(a -> a.getAuthority()).toList();
        boolean admin = roles.contains("ADMIN_MD") && otorgados.contains("ADMIN_MD");
        boolean propietario = roles.contains("REVENDEDOR") && otorgados.contains("REVENDEDOR")
                && sf.getRevendedorId().toString().equals(auth.resolveRevendedorId(usuario.getId()));
        if (admin) return new Sesion(sf.getRevendedorId(), null, usuario.getNombre(), sf.getDominio());
        credenciales.findByRevendedor_IdAndUsuario_Id(sf.getRevendedorId(), usuario.getId()).ifPresent(c -> {
            if (!c.isActivo()) throw denegado();
        });
        if (propietario) return new Sesion(sf.getRevendedorId(), null, usuario.getNombre(), sf.getDominio());
        if (!roles.contains("ASESOR_VENTA") || !otorgados.contains("ASESOR_VENTA")) throw denegado();
        var asesor = asesores.findByUsuario_IdAndRevendedor_Id(usuario.getId(), sf.getRevendedorId())
                .filter(a -> a.isActivo()).orElseThrow(this::denegado);
        return new Sesion(sf.getRevendedorId(), asesor.getId(), asesor.getNombre(), sf.getDominio());
    }

    public Enlace compartir(String host, List<UUID> productos, Authentication authentication) {
        var sesion = sesion(host, authentication);
        for (UUID id : productos) catalogo.getProductoDetalle(id, sesion.revendedorId());
        var url = UriComponentsBuilder.fromUriString("https://" + sesion.storefrontHost());
        if (productos.size() == 1) url.path("/api/public/share/producto/" + productos.get(0));
        else {
            url.path("/api/public/share/lista");
            url.queryParam("storefrontHost", sesion.storefrontHost());
            url.queryParam("lista", String.join(",", productos.stream().map(UUID::toString).toList()));
        }
        if (sesion.asesorId() != null) url.queryParam("asesorId", sesion.asesorId());
        return new Enlace(url.build().encode().toUriString());
    }

    private AccessDeniedException denegado() { return new AccessDeniedException("Acceso no disponible"); }
}
