-- La ausencia de configuración equivale a financiación desactivada.
CREATE TABLE storefront_financiacion (
    id CHAR(36) NOT NULL PRIMARY KEY,
    storefront_id CHAR(36) NOT NULL,
    habilitada BIT(1) NOT NULL DEFAULT b'0',
    condiciones VARCHAR(1000) NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    CONSTRAINT uk_financiacion_storefront UNIQUE (storefront_id),
    CONSTRAINT fk_financiacion_storefront FOREIGN KEY (storefront_id) REFERENCES revendedor_storefront(id)
);
CREATE TABLE storefront_financiacion_planes (
    financiacion_id CHAR(36) NOT NULL,
    posicion INT NOT NULL,
    id CHAR(36) NOT NULL,
    nombre VARCHAR(80) NULL,
    cuotas INT NOT NULL,
    recargo_porcentaje DECIMAL(7,2) NOT NULL,
    activo BIT(1) NOT NULL,
    destacado BIT(1) NOT NULL,
    PRIMARY KEY (financiacion_id, posicion),
    CONSTRAINT uk_financiacion_plan UNIQUE (financiacion_id, id),
    CONSTRAINT fk_financiacion_plan FOREIGN KEY (financiacion_id) REFERENCES storefront_financiacion(id),
    CONSTRAINT ck_financiacion_cuotas CHECK (cuotas BETWEEN 1 AND 120),
    CONSTRAINT ck_financiacion_recargo CHECK (recargo_porcentaje BETWEEN 0 AND 10000),
    CONSTRAINT ck_financiacion_destacado CHECK (destacado = b'0' OR activo = b'1')
);
