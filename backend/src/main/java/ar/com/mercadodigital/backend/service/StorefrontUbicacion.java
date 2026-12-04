package ar.com.mercadodigital.backend.service;

import java.net.URI;
import ar.com.mercadodigital.backend.entity.RevendedorStorefront;
import ar.com.mercadodigital.backend.exception.BadRequestException;

/** Solo se almacenan URLs insertables; nunca HTML ni URLs que el servidor deba resolver. */
public final class StorefrontUbicacion {
    private StorefrontUbicacion() {}

    public static String normalizarMapa(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            URI uri = URI.create(value.trim());
            if (!"https".equals(uri.getScheme()) || uri.getUserInfo() != null || uri.getPort() != -1
                    || uri.getFragment() != null || !("www.google.com".equalsIgnoreCase(uri.getHost())
                    || "google.com".equalsIgnoreCase(uri.getHost())) || !"/maps/embed".equals(uri.getPath())
                    || uri.getRawQuery() == null || !uri.getRawQuery().matches("(?:[^&]*&)*pb=[^&]+(?:&.*)?")) {
                throw new IllegalArgumentException();
            }
            return uri.toASCIIString();
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Pegá el mapa desde Google Maps: Compartir → Insertar un mapa → Copiar HTML.");
        }
    }

    public static boolean publicable(RevendedorStorefront sf) {
        if (!sf.isPublicarUbicacion() || sf.getDireccionComercial() == null || sf.getDireccionComercial().isBlank()) return false;
        try { return normalizarMapa(sf.getMapaEmbedUrl()) != null; }
        catch (BadRequestException ex) { return false; }
    }
}
