ALTER TABLE revendedor_storefront
    MODIFY COLUMN direccion_comercial VARCHAR(500),
    ADD COLUMN publicar_ubicacion BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN mapa_embed_url VARCHAR(6000);

ALTER TABLE catalogo_configuraciones
    ADD COLUMN plazo_entrega_dias INT,
    ADD COLUMN mostrar_plazo_entrega BOOLEAN NOT NULL DEFAULT FALSE;
