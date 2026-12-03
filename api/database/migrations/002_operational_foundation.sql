CREATE TABLE business_settings (
    setting_key VARCHAR(100) NOT NULL,
    setting_value JSON NOT NULL,
    description VARCHAR(255) NOT NULL,
    updated_at DATETIME(6) NOT NULL
        DEFAULT CURRENT_TIMESTAMP(6)
        ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (setting_key)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_events (
    audit_event_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    correlation_id CHAR(36) NOT NULL,
    actor_type VARCHAR(30) NOT NULL,
    actor_id VARCHAR(100) DEFAULT NULL,
    event_type VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) DEFAULT NULL,
    entity_id VARCHAR(100) DEFAULT NULL,
    outcome ENUM('success', 'failure', 'denied') NOT NULL,
    metadata JSON DEFAULT NULL,
    created_at DATETIME(6) NOT NULL
        DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (audit_event_id),
    KEY idx_audit_correlation (correlation_id),
    KEY idx_audit_actor (actor_type, actor_id, created_at),
    KEY idx_audit_event (event_type, created_at),
    KEY idx_audit_entity (entity_type, entity_id, created_at)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

CREATE TABLE event_outbox (
    event_id CHAR(36) NOT NULL,
    correlation_id CHAR(36) NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    aggregate_type VARCHAR(100) NOT NULL,
    aggregate_id VARCHAR(100) NOT NULL,
    payload JSON NOT NULL,
    status ENUM(
        'pending',
        'processing',
        'completed',
        'failed'
    ) NOT NULL DEFAULT 'pending',
    attempt_count INT UNSIGNED NOT NULL DEFAULT 0,
    available_at DATETIME(6) NOT NULL
        DEFAULT CURRENT_TIMESTAMP(6),
    lease_expires_at DATETIME(6) DEFAULT NULL,
    lease_token CHAR(36) DEFAULT NULL,
    last_error_code VARCHAR(100) DEFAULT NULL,
    completed_at DATETIME(6) DEFAULT NULL,
    created_at DATETIME(6) NOT NULL
        DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (event_id),
    KEY idx_outbox_pending (status, available_at),
    KEY idx_outbox_lease (status, lease_expires_at),
    KEY idx_outbox_aggregate (aggregate_type, aggregate_id),
    KEY idx_outbox_correlation (correlation_id)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;
