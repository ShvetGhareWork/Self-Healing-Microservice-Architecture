package com.example.identity.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

@Service
public class StaffCredentialEmailService {

    private static final Logger log = LoggerFactory.getLogger(StaffCredentialEmailService.class);

    private final JavaMailSender mailSender;
    private final String frontendBaseUrl;
    private final String mailUsername;
    private final String mailPassword;

    public StaffCredentialEmailService(
            JavaMailSender mailSender,
            @Value("${app.frontend.base-url:http://localhost:3000}") String frontendBaseUrl,
            @Value("${spring.mail.username:}") String mailUsername,
            @Value("${spring.mail.password:}") String mailPassword) {
        this.mailSender = mailSender;
        this.frontendBaseUrl = frontendBaseUrl;
        this.mailUsername = mailUsername;
        this.mailPassword = mailPassword;
    }

    public void sendWelcomeCredentials(String toEmail, String fullName,
                                       String staffId, String badgeToken, String role) throws Exception {
        log.info("Preparing welcome credentials email for staffId: {}, role: {}, email: {}", staffId, role, toEmail);

        if (mailUsername == null || mailUsername.isBlank() || mailPassword == null || mailPassword.isBlank()) {
            log.warn("⚠️ [SMTP DISABLED] MAIL_USERNAME / MAIL_PASSWORD not configured. Simulated credential delivery for staffId: {}, email: {}, badgeToken: {}", staffId, toEmail, badgeToken);
            return;
        }

        String sanitizedName = (fullName != null && !fullName.isBlank()) ? fullName.trim() : "Clinical Staff Member";
        String roleCode = (role != null && !role.isBlank()) ? role.trim().toUpperCase() : "STAFF";
        String roleLabel = roleCode.replace("_", " ");
        String terminalName = resolveTerminalName(roleCode);
        String loginUrl = resolveLoginUrl(roleCode);

        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(
                message,
                MimeMessageHelper.MULTIPART_MODE_MIXED_RELATED,
                StandardCharsets.UTF_8.name()
        );

        // Distinct sender display name + unique subject & reference ID so Gmail never threads different workers together
        helper.setFrom(new InternetAddress(mailUsername, "MediCore " + roleLabel + " Onboarding", StandardCharsets.UTF_8.name()));
        helper.setTo(toEmail);
        helper.setSubject("MediCore [" + roleLabel + "] Credentials — " + sanitizedName + " (" + staffId + ")");
        message.setHeader("X-Entity-Ref-ID", UUID.randomUUID().toString());

        // QR payload format parsed by the terminal scanner
        String qrPayload = "{\"staffId\":\"" + staffId + "\",\"badgeToken\":\"" + badgeToken + "\"}";
        byte[] qrPng = generateQrPng(qrPayload, 260, 260);

        String plainText = buildPlainText(sanitizedName, staffId, roleLabel, terminalName, badgeToken, loginUrl);
        String html = buildHtml(sanitizedName, staffId, roleLabel, terminalName, badgeToken, loginUrl);

        // In Spring MimeMessageHelper: setText MUST be called before addInline / addAttachment
        helper.setText(plainText, html);

        try {
            helper.addInline("qrcode", new ByteArrayResource(qrPng), "image/png");
        } catch (Exception e) {
            log.warn("Could not add inline CID image: {}", e.getMessage());
        }

        try {
            helper.addAttachment("medicore-qr-" + staffId + ".png", new ByteArrayResource(qrPng), "image/png");
        } catch (Exception e) {
            log.warn("Could not attach QR PNG: {}", e.getMessage());
        }

        mailSender.send(message);
        log.info("✅ Welcome credentials email successfully dispatched via SMTP to {} for {} ({})", toEmail, staffId, roleCode);
    }

    private String resolveTerminalName(String roleCode) {
        return switch (roleCode) {
            case "PATHOLOGIST", "LAB_TECHNICIAN" -> "Laboratory & Diagnostics Workstation";
            case "PHARMACIST" -> "Pharmacy & eMAR Workstation";
            case "INSURANCE_COORDINATOR" -> "Insurance & Billing Workstation";
            case "ADMIN", "ADMINISTRATIVE" -> "Administrative Operations Console";
            default -> "Clinical Bedside Workstation";
        };
    }

    private String resolveLoginUrl(String roleCode) {
        return switch (roleCode) {
            case "ADMIN", "ADMINISTRATIVE" -> frontendBaseUrl + "/admin/login";
            default -> frontendBaseUrl + "/clinical/login";
        };
    }

    public byte[] generateQrPng(String content, int width, int height) throws Exception {
        QRCodeWriter writer = new QRCodeWriter();
        BitMatrix matrix = writer.encode(content, BarcodeFormat.QR_CODE, width, height);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        MatrixToImageWriter.writeToStream(matrix, "PNG", baos);
        return baos.toByteArray();
    }

    private String buildPlainText(String fullName, String staffId, String roleLabel,
                                  String terminalName, String badgeToken, String loginUrl) {
        return """
            MEDICORE EHR — %s
            ====================================================

            Hello %s,

            Your %s credentials have been provisioned.

            - Role: %s
            - Staff ID: %s
            - Badge Token (Manual Entry): %s

            Workstation Login URL:
            %s

            Use your Staff ID and Badge Token or scan the attached QR badge (%s) at any workstation.
            Confidential medical staff credential. Do not share or forward.
            """.formatted(terminalName.toUpperCase(), fullName, terminalName, roleLabel, staffId, badgeToken, loginUrl, "medicore-qr-" + staffId + ".png");
    }

    private String buildHtml(String fullName, String staffId, String roleLabel,
                             String terminalName, String badgeToken, String loginUrl) {
        return """
            <!DOCTYPE html>
            <html lang="en">
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>MediCore %s Credentials — %s</title>
              <style>
                @media only screen and (max-width: 600px) {
                  .email-wrapper {
                    padding: 12px 8px !important;
                  }
                  .email-container {
                    width: 100%% !important;
                  }
                  .stack-col {
                    display: block !important;
                    width: 100%% !important;
                    box-sizing: border-box !important;
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                  }
                  .stack-col-right {
                    padding-top: 16px !important;
                  }
                  .header-cell {
                    padding: 12px 16px !important;
                  }
                  .body-cell {
                    padding: 18px 16px !important;
                  }
                  .hide-mobile {
                    display: none !important;
                  }
                }
              </style>
            </head>
            <body style="margin: 0; padding: 0; font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F3F4F6; color: #111827;">
              <table role="presentation" class="email-wrapper" width="100%%" border="0" cellspacing="0" cellpadding="0" style="background-color: #F3F4F6; padding: 28px 16px;">
                <tr>
                  <td align="center">
                    <table role="presentation" class="email-container" width="100%%" border="0" cellspacing="0" cellpadding="0" style="max-width: 720px; width: 100%%; background-color: #FFFFFF; border: 1px solid #D1D5DB; border-radius: 3px; overflow: hidden;">

                      <!-- Row 1: Slim EHR Workstation Header Bar -->
                      <tr>
                        <td class="header-cell" style="background-color: #F9FAFB; border-bottom: 1px solid #D1D5DB; padding: 12px 24px;">
                          <table role="presentation" width="100%%" border="0" cellspacing="0" cellpadding="0">
                            <tr>
                              <td align="left" style="font-size: 12px; font-weight: 700; color: #111827; letter-spacing: -0.01em;">
                                MEDICORE EHR <span style="color: #D1D5DB; font-weight: 400; padding: 0 6px;">|</span> <span style="color: #4B5563; font-weight: 500;">%s</span>
                              </td>
                              <td align="right" class="hide-mobile">
                                <span style="display: inline-block; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; color: #047857; background-color: #ECFDF5; border: 1px solid #A7F3D0; padding: 2px 7px; border-radius: 2px; text-transform: uppercase;">
                                  HIPAA COMPLIANT
                                </span>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>

                      <!-- Row 2: Horizontal Desktop / Stacked Mobile Content -->
                      <tr>
                        <td class="body-cell" style="padding: 24px;">
                          <table role="presentation" width="100%%" border="0" cellspacing="0" cellpadding="0">
                            <tr valign="top">

                              <!-- Left Column: Credentials & CTA -->
                              <td class="stack-col" width="58%%" style="padding-right: 18px;">
                                <p style="margin: 0 0 6px 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #1D4ED8;">
                                  STAFF CREDENTIAL PROVISIONING
                                </p>
                                <h1 style="margin: 0 0 10px 0; font-size: 18px; font-weight: 700; color: #111827; letter-spacing: -0.02em;">
                                  Hello %s,
                                </h1>
                                <p style="margin: 0 0 18px 0; font-size: 13px; line-height: 1.5; color: #4B5563;">
                                  Your hospital account has been provisioned for the <strong style="color: #111827;">%s</strong>. Use your scannable QR badge or manual Staff ID credentials below to sign in.
                                </p>

                                <!-- Structured EHR Key-Value Table -->
                                <table role="presentation" width="100%%" border="0" cellspacing="0" cellpadding="0" style="background-color: #F9FAFB; border: 1px solid #D1D5DB; border-radius: 3px; margin-bottom: 18px;">
                                  <tr>
                                    <td style="padding: 9px 12px; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #6B7280; border-bottom: 1px solid #E5E7EB; width: 38%%;">
                                      Assigned Role
                                    </td>
                                    <td style="padding: 9px 12px; font-size: 12px; font-weight: 700; color: #1D4ED8; text-align: right; border-bottom: 1px solid #E5E7EB;">
                                      %s
                                    </td>
                                  </tr>
                                  <tr>
                                    <td style="padding: 9px 12px; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #6B7280; border-bottom: 1px solid #E5E7EB;">
                                      Staff ID
                                    </td>
                                    <td style="padding: 9px 12px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; font-weight: 700; color: #111827; text-align: right; border-bottom: 1px solid #E5E7EB;">
                                      %s
                                    </td>
                                  </tr>
                                  <tr>
                                    <td style="padding: 9px 12px; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #6B7280; vertical-align: top;">
                                      Badge Token
                                    </td>
                                    <td style="padding: 9px 12px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; color: #111827; text-align: right; word-break: break-all;">
                                      %s
                                    </td>
                                  </tr>
                                </table>

                                <!-- Primary Workstation CTA -->
                                <table role="presentation" border="0" cellspacing="0" cellpadding="0" width="100%%">
                                  <tr>
                                    <td align="left">
                                      <a href="%s" target="_blank" style="display: inline-block; background-color: #1D4ED8; color: #FFFFFF; text-decoration: none; font-size: 12px; font-weight: 600; padding: 10px 18px; border-radius: 3px;">
                                        Open Workstation Login &rarr;
                                      </a>
                                    </td>
                                  </tr>
                                </table>
                              </td>

                              <!-- Right Column: Scannable QR Badge Panel -->
                              <td class="stack-col stack-col-right" width="42%%" style="padding-left: 6px;">
                                <table role="presentation" width="100%%" border="0" cellspacing="0" cellpadding="0" style="background-color: #F9FAFB; border: 1px solid #D1D5DB; border-radius: 3px;">
                                  <tr>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #E5E7EB; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; text-transform: uppercase; color: #1D4ED8; text-align: center;">
                                      SCAN AT TERMINAL CAMERA
                                    </td>
                                  </tr>
                                  <tr>
                                    <td align="center" style="padding: 16px 12px; background-color: #FFFFFF;">
                                      <img src="cid:qrcode" alt="Staff Login QR Code (%s)" width="176" height="176" style="display: block; border: 1px solid #E5E7EB; padding: 6px; background-color: #FFFFFF; max-width: 100%%; height: auto;" />
                                      <p style="margin: 10px 0 0 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; font-weight: 700; color: #111827;">
                                        %s
                                      </p>
                                      <p style="margin: 2px 0 0 0; font-size: 11px; color: #6B7280;">
                                        %s
                                      </p>
                                    </td>
                                  </tr>
                                </table>
                              </td>

                            </tr>
                          </table>
                        </td>
                      </tr>

                      <!-- Row 3: Slim Footer -->
                      <tr>
                        <td style="background-color: #F9FAFB; padding: 12px 24px; border-top: 1px solid #D1D5DB; font-size: 11px; color: #6B7280;">
                          <table role="presentation" width="100%%" border="0" cellspacing="0" cellpadding="0">
                            <tr>
                              <td align="left">
                                Confidential medical staff credential. Do not forward or share.
                              </td>
                              <td align="right" class="hide-mobile" style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px;">
                                TLS 1.3 ENCRYPTED
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>

                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """.formatted(
                roleLabel, staffId,
                terminalName,
                fullName,
                terminalName,
                roleLabel,
                staffId,
                badgeToken,
                loginUrl,
                staffId,
                staffId,
                roleLabel
        );
    }
}
