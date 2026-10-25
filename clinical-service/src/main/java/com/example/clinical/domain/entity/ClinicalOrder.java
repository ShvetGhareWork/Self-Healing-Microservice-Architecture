package com.example.clinical.domain.entity;

import com.example.clinical.domain.enums.OrderKind;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "clinical_order")
public class ClinicalOrder {

    @Id
    @Column(name = "entry_id", updatable = false, nullable = false)
    private UUID entryId;

    @Enumerated(EnumType.STRING)
    @Column(name = "order_kind", updatable = false, nullable = false, length = 16)
    private OrderKind orderKind;

    @Column(name = "requested_item", updatable = false, nullable = false, columnDefinition = "text")
    private String requestedItem;

    @Column(name = "catalog_code", updatable = false, length = 128)
    private String catalogCode;

    @Column(name = "priority", updatable = false, length = 16)
    private String priority;

    @Column(name = "indication", updatable = false, columnDefinition = "text")
    private String indication;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "details", updatable = false, columnDefinition = "jsonb")
    private String details;

    protected ClinicalOrder() {
        // Required by JPA
    }

    public ClinicalOrder(UUID entryId,
                         OrderKind orderKind,
                         String requestedItem,
                         String catalogCode,
                         String priority,
                         String indication,
                         String details) {
        this.entryId = Objects.requireNonNull(entryId, "entryId must not be null");
        this.orderKind = Objects.requireNonNull(orderKind, "orderKind must not be null");
        this.requestedItem = Objects.requireNonNull(requestedItem, "requestedItem must not be null");
        this.catalogCode = catalogCode;
        this.priority = priority;
        this.indication = indication;
        this.details = details;
    }

    public UUID getEntryId() {
        return entryId;
    }

    public OrderKind getOrderKind() {
        return orderKind;
    }

    public String getRequestedItem() {
        return requestedItem;
    }

    public String getCatalogCode() {
        return catalogCode;
    }

    public String getPriority() {
        return priority;
    }

    public String getIndication() {
        return indication;
    }

    public String getDetails() {
        return details;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        ClinicalOrder that = (ClinicalOrder) o;
        return Objects.equals(entryId, that.entryId);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(entryId);
    }
}
