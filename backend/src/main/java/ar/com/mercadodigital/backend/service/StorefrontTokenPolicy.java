package ar.com.mercadodigital.backend.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ar.com.mercadodigital.backend.repository.AsesorVentaRepository;
import ar.com.mercadodigital.backend.repository.UsuarioRepository;
import ar.com.mercadodigital.backend.security.JwtService;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class StorefrontTokenPolicy {
    private final UsuarioRepository usuarios;
    private final AsesorVentaRepository asesores;
    private final AuthService auth;

    @Transactional(readOnly = true)
    public boolean asesorVigente(JwtService.ClaimsJwt claims) {
        if (!claims.roles().contains("ASESOR_VENTA") || claims.roles().stream()
                .anyMatch(r -> r.equals("REVENDEDOR") || r.equals("ADMIN_MD"))) return true;
        return usuarios.findById(claims.usuarioId()).filter(u -> u.isActivo()
                && u.getEmail().equalsIgnoreCase(claims.email())
                && auth.resolverRoles(u).contains("ASESOR_VENTA"))
                .filter(u -> asesores.existsByUsuario_IdAndActivoTrue(u.getId())).isPresent();
    }
}
