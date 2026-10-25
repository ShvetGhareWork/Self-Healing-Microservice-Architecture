package com.example.identity.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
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
        sendWelcomeCredentials(toEmail, fullName, staffId, badgeToken, role, null, null);
    }

    public void sendWelcomeCredentials(String toEmail, String fullName,
                                       String staffId, String badgeToken, String role,
                                       String designation, String department) throws Exception {
        log.info("Preparing welcome credentials email for staffId: {}, email: {}", staffId, toEmail);

        if (mailUsername == null || mailUsername.isBlank() || mailPassword == null || mailPassword.isBlank()) {
            log.warn("⚠️ [SMTP DISABLED] MAIL_USERNAME / MAIL_PASSWORD not configured. Simulated credential delivery for staffId: {}, email: {}, badgeToken: {}", staffId, toEmail, badgeToken);
            return;
        }

        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, MimeMessageHelper.MULTIPART_MODE_MIXED_RELATED, StandardCharsets.UTF_8.name());

        helper.setFrom(mailUsername);
        helper.setTo(toEmail);

        // Subject: Welcome to MediCore (name and designation) — Your Clinical Terminal Login Credentials
        String displayName = (fullName != null && !fullName.isBlank()) ? fullName : "Staff Member";
        String displayRole = (designation != null && !designation.isBlank())
                ? designation
                : (role != null ? role.replace("_", " ") : "Clinical Staff");

        String subject = "Welcome to MediCore " + displayName + " (" + displayRole + ") — Your Clinical Terminal Login Credentials";
        helper.setSubject(subject);

        // Generate QR code PNG
        String qrPayload = "{\"staffId\":\"" + staffId + "\",\"badgeToken\":\"" + badgeToken + "\"}";
        byte[] qrPng = generateQrPng(qrPayload, 260, 260);

        String loginUrl = frontendBaseUrl + "/clinical/login";
        String plainText = buildPlainText(displayName, staffId, role, designation, department, badgeToken, loginUrl);
        String html = buildHtml(displayName, staffId, role, designation, department, badgeToken, loginUrl);

        // In Spring MimeMessageHelper: setText MUST be called before addInline
        helper.setText(plainText, html);

        // Attach as inline CID image - reliably rendered by Gmail, Outlook, Apple Mail
        try {
            helper.addInline("qrcode", new ByteArrayResource(qrPng), "image/png");
        } catch (Exception e) {
            log.warn("Could not add inline CID image: {}", e.getMessage());
        }

        mailSender.send(message);
        log.info("✅ Welcome credentials email successfully dispatched via SMTP to {}", toEmail);
    }

    public byte[] generateQrPng(String content, int width, int height) throws Exception {
        QRCodeWriter writer = new QRCodeWriter();
        BitMatrix matrix = writer.encode(content, BarcodeFormat.QR_CODE, width, height);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        MatrixToImageWriter.writeToStream(matrix, "PNG", baos);
        return baos.toByteArray();
    }

    private String buildPlainText(String fullName, String staffId, String role, String designation, String department, String badgeToken, String loginUrl) {
        String roleStr = designation != null && !designation.isBlank() ? designation : (role != null ? role.replace("_", " ") : "Clinical Staff");
        String deptStr = department != null && !department.isBlank() ? department : "Clinical Unit";

        return """
            MEDICORE HOSPITAL INFORMATION SYSTEM • CLINICAL CREDENTIALS REGISTRY
            ======================================================================

            Hello %s,

            Your clinical terminal credentials have been provisioned by an administrative operator.
            Use your scannable QR badge or Staff ID to authenticate at point-of-care workstations.

            CREDENTIAL SUMMARY:
            - Full Name: %s
            - Designation: %s
            - Department: %s
            - Staff ID: %s
            - Badge Token (Manual Entry): %s

            Clinical Terminal Login URL:
            %s

            CONFIDENTIALITY NOTICE:
            This email contains sensitive hospital authentication credentials.
            Do not forward or share this QR code or badge token with unauthorized personnel.
            """.formatted(fullName, fullName, roleStr, deptStr, staffId, badgeToken, loginUrl);
    }

    private String buildHtml(String fullName, String staffId, String role, String designation, String department, String badgeToken, String loginUrl) {
        String roleStr = designation != null && !designation.isBlank() ? designation : (role != null ? role.replace("_", " ") : "Clinical Staff");
        String deptStr = department != null && !department.isBlank() ? department : "Clinical Unit";

        return """
            <!DOCTYPE html>
            <html lang="en">
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>MediCore Clinical Credentials</title>
              <style>
                body {
                  margin: 0;
                  padding: 0;
                  background-color: #F3F4F6;
                  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
                  -webkit-text-size-adjust: 100%%;
                  -ms-text-size-adjust: 100%%;
                }
                table {
                  border-collapse: collapse;
                  mso-table-lspace: 0pt;
                  mso-table-rspace: 0pt;
                }
                @media only screen and (max-width: 620px) {
                  .email-container {
                    width: 100%% !important;
                    max-width: 100%% !important;
                    border-radius: 0 !important;
                    border-left: none !important;
                    border-right: none !important;
                  }
                  .mobile-padding {
                    padding: 20px 16px !important;
                  }
                  .mobile-header-padding {
                    padding: 16px 16px 12px 16px !important;
                  }
                  .mobile-title {
                    font-size: 16px !important;
                  }
                  .mobile-label-col {
                    width: 38%% !important;
                    font-size: 11px !important;
                  }
                  .mobile-val-col {
                    width: 62%% !important;
                    font-size: 12px !important;
                  }
                  .qr-img {
                    width: 160px !important;
                    height: 160px !important;
                  }
                  .action-btn {
                    width: 100%% !important;
                    padding: 12px 16px !important;
                    box-sizing: border-box !important;
                    text-align: center !important;
                  }
                }
              </style>
            </head>
            <body style="margin: 0; padding: 0; background-color: #F3F4F6; color: #111827;">
              <!-- Outer Wrapper -->
              <table role="presentation" width="100%%" border="0" cellspacing="0" cellpadding="0" style="background-color: #F3F4F6; padding: 24px 8px;">
                <tr>
                  <td align="center">
                    <!-- Main Card Container matching Hospital EHR Workstation (1px solid #D1D5DB, rounded 3px) -->
                    <table role="presentation" class="email-container" width="100%%" border="0" cellspacing="0" cellpadding="0" style="max-width: 580px; width: 100%%; background-color: #FFFFFF; border: 1px solid #D1D5DB; border-radius: 3px; overflow: hidden; margin: 0 auto;">
                      
                      <!-- 1. SLIM EHR HEADER -->
                      <tr>
                        <td class="mobile-header-padding" style="background-color: #FFFFFF; padding: 20px 24px 14px 24px; border-bottom: 1px solid #E5E7EB;">
                          <div style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 600; letter-spacing: 0.8px; color: #6B7280; text-transform: uppercase;">
                            MEDICORE HOSPITAL INFORMATION SYSTEM • CLINICAL CREDENTIALS REGISTRY
                          </div>
                          <h1 class="mobile-title" style="margin: 6px 0 2px 0; font-size: 18px; font-weight: 700; color: #111827; letter-spacing: -0.2px;">
                            Clinical Terminal Access Pass
                          </h1>
                          <p style="margin: 0; font-size: 12px; color: #6B7280;">
                            Point-of-Care Bedside Workstation Authentication & Credentials
                          </p>
                        </td>
                      </tr>

                      <!-- 2. BODY CONTENT -->
                      <tr>
                        <td class="mobile-padding" style="padding: 24px;">
                          <!-- Salutation -->
                          <p style="margin: 0 0 12px 0; font-size: 14px; color: #111827;">
                            Hello <strong style="color: #111827;">%s</strong>,
                          </p>
                          <p style="margin: 0 0 20px 0; font-size: 13px; line-height: 1.55; color: #4B5563;">
                            An administrative operator has provisioned your medical credentials for bedside and clinical station workstations. Use your scannable QR badge or your Staff ID to authenticate at any clinical terminal.
                          </p>

                          <!-- Staff Record Summary Table (Hospital EHR Dense Style) -->
                          <table role="presentation" width="100%%" border="0" cellspacing="0" cellpadding="0" style="background-color: #FFFFFF; border: 1px solid #D1D5DB; border-radius: 3px; margin-bottom: 22px; font-size: 12px;">
                            <tr style="background-color: #F9FAFB; border-bottom: 1px solid #E5E7EB;">
                              <td colspan="2" style="padding: 8px 14px; font-weight: 600; color: #111827; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">
                                Verified Staff Registry Details
                              </td>
                            </tr>
                            <tr>
                              <td class="mobile-label-col" style="padding: 8px 14px; color: #6B7280; font-weight: 500; width: 32%%; border-bottom: 1px solid #E5E7EB;">Full Name</td>
                              <td class="mobile-val-col" style="padding: 8px 14px; color: #111827; font-weight: 600; border-bottom: 1px solid #E5E7EB;">%s</td>
                            </tr>
                            <tr>
                              <td class="mobile-label-col" style="padding: 8px 14px; color: #6B7280; font-weight: 500; border-bottom: 1px solid #E5E7EB;">Designation</td>
                              <td class="mobile-val-col" style="padding: 8px 14px; color: #2563EB; font-weight: 600; border-bottom: 1px solid #E5E7EB;">%s</td>
                            </tr>
                            <tr>
                              <td class="mobile-label-col" style="padding: 8px 14px; color: #6B7280; font-weight: 500; border-bottom: 1px solid #E5E7EB;">Department</td>
                              <td class="mobile-val-col" style="padding: 8px 14px; color: #111827; border-bottom: 1px solid #E5E7EB;">%s</td>
                            </tr>
                            <tr>
                              <td class="mobile-label-col" style="padding: 8px 14px; color: #6B7280; font-weight: 500; border-bottom: 1px solid #E5E7EB;">Staff ID</td>
                              <td class="mobile-val-col" style="padding: 8px 14px; color: #111827; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; font-weight: 700; border-bottom: 1px solid #E5E7EB;">%s</td>
                            </tr>
                            <tr>
                              <td class="mobile-label-col" style="padding: 8px 14px; color: #6B7280; font-weight: 500;">Badge Token (Manual)</td>
                              <td class="mobile-val-col" style="padding: 8px 14px; color: #374151; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; word-break: break-all;">%s</td>
                            </tr>
                          </table>

                          <!-- QR Code Badge Viewfinder Section -->
                          <table role="presentation" width="100%%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 22px;">
                            <tr>
                              <td align="center">
                                <div style="display: inline-block; width: 100%%; max-width: 290px; padding: 18px 16px; background-color: #F9FAFB; border: 1px solid #D1D5DB; border-radius: 3px; box-sizing: border-box; text-align: center;">
                                  <div style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.6px; color: #2563EB; margin-bottom: 12px;">
                                    [ Scan at Bedside Station Camera ]
                                  </div>
                                  
                                  <!-- QR Image with background container -->
                                  <div style="display: inline-block; background-color: #FFFFFF; padding: 10px; border: 1px solid #D1D5DB; border-radius: 2px;">
                                    <img src="cid:qrcode" alt="Staff Login QR Code" width="180" height="180" class="qr-img" style="display: block; margin: 0 auto; border: none; width: 180px; height: 180px;" />
                                  </div>

                                  <div style="font-size: 11px; color: #6B7280; margin-top: 10px; line-height: 1.4;">
                                    Hold this code up to the bedside terminal webcam or barcode scanner for instant login.
                                  </div>
                                </div>
                              </td>
                            </tr>
                          </table>

                          <!-- Primary Action Button -->
                          <table role="presentation" width="100%%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 20px;">
                            <tr>
                              <td align="center">
                                <a href="%s" target="_blank" class="action-btn" style="display: inline-block; background-color: #2563EB; color: #FFFFFF; text-decoration: none; font-size: 13px; font-weight: 600; padding: 10px 24px; border-radius: 3px; text-align: center;">
                                  Launch Clinical Terminal Workspace &rarr;
                                </a>
                              </td>
                            </tr>
                          </table>

                          <!-- Compliance / Security Notice Box -->
                          <table role="presentation" width="100%%" border="0" cellspacing="0" cellpadding="0">
                            <tr>
                              <td style="padding: 10px 14px; background-color: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 3px; font-size: 11px; color: #4B5563; line-height: 1.45;">
                                <strong style="color: #111827;">HIPAA & Security Compliance:</strong> This automated email contains privileged clinical point-of-care credentials. Do not forward or distribute this badge pass. For security revocations, contact the Hospital Operations Administrator.
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>

                      <!-- 3. SLIM FOOTER -->
                      <tr>
                        <td style="background-color: #F9FAFB; padding: 14px 24px; border-top: 1px solid #E5E7EB; text-align: center; font-size: 11px; color: #6B7280;">
                          MediCore Hospital Information System • Clinical Point-of-Care Terminal Security
                        </td>
                      </tr>

                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """.formatted(fullName, fullName, roleStr, deptStr, staffId, badgeToken, loginUrl);
    }
}