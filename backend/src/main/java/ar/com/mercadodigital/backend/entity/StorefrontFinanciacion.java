package ar.com.mercadodigital.backend.entity;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import lombok.Getter;
import lombok.Setter;

@Getter @Setter @Entity
@Table(name = "storefront_financiacion")
public class StorefrontFinanciacion extends BaseEntity {
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "storefront_id", nullable = false, unique = true)
    private RevendedorStorefront storefront;
    @Column(nullable = false)
    private boolean habilitada;
    @Column(length = 1000)
    private String condiciones;
    @Version
    private long version;

    // Los planes forman un agregado: su modificación incrementa la versión de configuración.
    @ElementCollection
    @CollectionTable(name = "storefront_financiacion_planes", joinColumns = @JoinColumn(name = "financiacion_id"))
    @OrderColumn(name = "posicion")
    private List<Plan> planes = new ArrayList<>();

    @Getter @Setter @Embeddable
    public static class Plan {
        @JdbcTypeCode(SqlTypes.CHAR) @Column(nullable = false, length = 36)
        private UUID id;
        @Column(length = 80)
        private String nombre;
        @Column(nullable = false)
        private int cuotas;
        @Column(name = "recargo_porcentaje", nullable = false, precision = 7, scale = 2)
        private BigDecimal recargoPorcentaje;
        @Column(nullable = false)
        private boolean activo;
        @Column(nullable = false)
        private boolean destacado;
    }
}
