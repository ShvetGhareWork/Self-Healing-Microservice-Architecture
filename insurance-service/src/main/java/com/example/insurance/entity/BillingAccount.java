package com.example.insurance.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "billing_account")
public class BillingAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private Long patientId;

    @Column(nullable = false, length = 32)
    private String paymentCategory = "SELF_PAY"; // SELF_PAY, INSURANCE, GOVERNMENT_SCHEME, CORPORATE

    @Column(length = 32)
    private String billingParty = "PATIENT"; // PATIENT, SPONSOR, EMPLOYER, INSURER

    private String billingName;
    @Column(columnDefinition = "text")
    private String billingAddress;
    private String gstin;
    private String corporateName;
    private String corporateId;
    private String sponsorName;
    private String sponsorContact;

    @Column(precision = 12, scale = 2)
    private BigDecimal depositAmount;
    private String paymentMode; // CASH, CARD, UPI, BANK_TRANSFER
    private String advanceReceiptNumber;

    @Column(columnDefinition = "text")
    private String billingInstructions;

    // Financial Guarantor (explicitly NOT a medical decision-maker)
    private String guarantorName;
    private String guarantorRelationship;
    private String guarantorMobile;
    private String guarantorEmail;
    @Column(columnDefinition = "text")
    private String guarantorAddress;
    private String guarantorEmployer;
    private Boolean guarantorDeclarationSigned = false;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public BillingAccount() {
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public Long getPatientId() { return patientId; }
    public void setPatientId(Long patientId) { this.patientId = patientId; }

    public String getPaymentCategory() { return paymentCategory; }
    public void setPaymentCategory(String paymentCategory) { this.paymentCategory = paymentCategory; }

    public String getBillingParty() { return billingParty; }
    public void setBillingParty(String billingParty) { this.billingParty = billingParty; }

    public String getBillingName() { return billingName; }
    public void setBillingName(String billingName) { this.billingName = billingName; }

    public String getBillingAddress() { return billingAddress; }
    public void setBillingAddress(String billingAddress) { this.billingAddress = billingAddress; }

    public String getGstin() { return gstin; }
    public void setGstin(String gstin) { this.gstin = gstin; }

    public String getCorporateName() { return corporateName; }
    public void setCorporateName(String corporateName) { this.corporateName = corporateName; }

    public String getCorporateId() { return corporateId; }
    public void setCorporateId(String corporateId) { this.corporateId = corporateId; }

    public String getSponsorName() { return sponsorName; }
    public void setSponsorName(String sponsorName) { this.sponsorName = sponsorName; }

    public String getSponsorContact() { return sponsorContact; }
    public void setSponsorContact(String sponsorContact) { this.sponsorContact = sponsorContact; }

    public BigDecimal getDepositAmount() { return depositAmount; }
    public void setDepositAmount(BigDecimal depositAmount) { this.depositAmount = depositAmount; }

    public String getPaymentMode() { return paymentMode; }
    public void setPaymentMode(String paymentMode) { this.paymentMode = paymentMode; }

    public String getAdvanceReceiptNumber() { return advanceReceiptNumber; }
    public void setAdvanceReceiptNumber(String advanceReceiptNumber) { this.advanceReceiptNumber = advanceReceiptNumber; }

    public String getBillingInstructions() { return billingInstructions; }
    public void setBillingInstructions(String billingInstructions) { this.billingInstructions = billingInstructions; }

    public String getGuarantorName() { return guarantorName; }
    public void setGuarantorName(String guarantorName) { this.guarantorName = guarantorName; }

    public String getGuarantorRelationship() { return guarantorRelationship; }
    public void setGuarantorRelationship(String guarantorRelationship) { this.guarantorRelationship = guarantorRelationship; }

    public String getGuarantorMobile() { return guarantorMobile; }
    public void setGuarantorMobile(String guarantorMobile) { this.guarantorMobile = guarantorMobile; }

    public String getGuarantorEmail() { return guarantorEmail; }
    public void setGuarantorEmail(String guarantorEmail) { this.guarantorEmail = guarantorEmail; }

    public String getGuarantorAddress() { return guarantorAddress; }
    public void setGuarantorAddress(String guarantorAddress) { this.guarantorAddress = guarantorAddress; }

    public String getGuarantorEmployer() { return guarantorEmployer; }
    public void setGuarantorEmployer(String guarantorEmployer) { this.guarantorEmployer = guarantorEmployer; }

    public Boolean getGuarantorDeclarationSigned() { return guarantorDeclarationSigned; }
    public void setGuarantorDeclarationSigned(Boolean guarantorDeclarationSigned) { this.guarantorDeclarationSigned = guarantorDeclarationSigned; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
