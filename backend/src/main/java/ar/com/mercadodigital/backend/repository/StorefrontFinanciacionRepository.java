package ar.com.mercadodigital.backend.repository;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import ar.com.mercadodigital.backend.entity.StorefrontFinanciacion;

public interface StorefrontFinanciacionRepository extends JpaRepository<StorefrontFinanciacion, UUID> {
    Optional<StorefrontFinanciacion> findByStorefront_Id(UUID storefrontId);
}
