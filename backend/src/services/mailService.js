import nodemailer from 'nodemailer';

/**
 * Configure Nodemailer Transporter using Gmail SMTP credentials
 */
const getTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.SMTP_EMAIL,
      pass: process.env.SMTP_PASSWORD
    }
  });
};

/**
 * Send Registration OTP Email
 * Specific required format: "This is mail from Edumind AI's team your OTP is ..."
 */
export const sendRegistrationOtp = async (toEmail, otp) => {
  const transporter = getTransporter();

  const mailOptions = {
    from: `"EduMind AI Team" <${process.env.SMTP_EMAIL}>`,
    to: toEmail,
    subject: `EduMind AI Registration OTP: ${otp}`,
    text: `This is mail from Edumind AI's team your OTP is ${otp}.\n\nPlease enter this OTP to complete your registration. This code will expire in 10 minutes.\n\nIf you did not request this registration, please ignore this email.`,
    html: `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 580px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%); padding: 24px; text-align: center; color: white;">
          <h1 style="margin: 0; font-size: 24px; font-weight: 700; letter-spacing: 0.5px;">EduMind AI</h1>
          <p style="margin: 6px 0 0; font-size: 14px; opacity: 0.9;">Intelligent Course Learning Platform</p>
        </div>
        
        <div style="padding: 32px 28px; color: #1e293b; line-height: 1.6;">
          <p style="font-size: 16px; margin-top: 0; color: #334155;">
            <strong>This is mail from Edumind AI's team your OTP is:</strong>
          </p>
          
          <div style="text-align: center; margin: 28px 0;">
            <span style="display: inline-block; font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #4f46e5; background: #eef2ff; border: 2px dashed #6366f1; padding: 12px 28px; border-radius: 12px;">
              ${otp}
            </span>
          </div>

          <p style="font-size: 14px; color: #64748b; margin-bottom: 20px;">
            Please use this verification code to complete your registration on EduMind AI. This code is valid for <strong>10 minutes</strong>.
          </p>
          
          <div style="background-color: #f8fafc; border-left: 4px solid #6366f1; padding: 12px 16px; border-radius: 4px; font-size: 13px; color: #64748b;">
            If you did not request an account registration on EduMind AI, you can safely ignore this email.
          </div>
        </div>

        <div style="background-color: #f1f5f9; padding: 16px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0;">
          &copy; ${new Date().getFullYear()} EduMind AI Team. All rights reserved.
        </div>
      </div>
    `
  };

  const info = await transporter.sendMail(mailOptions);
  console.log(`[MailService] Registration OTP sent to ${toEmail}: ${info.messageId}`);
  return info;
};

/**
 * Send Password Reset Link (Link-based, NO OTP)
 */
export const sendPasswordResetEmail = async (toEmail, resetUrl) => {
  const transporter = getTransporter();

  const mailOptions = {
    from: `"EduMind AI Support" <${process.env.SMTP_EMAIL}>`,
    to: toEmail,
    subject: 'EduMind AI - Password Reset Request',
    text: `You are receiving this email because you (or someone else) has requested a password reset for your EduMind AI account.\n\nPlease reset your password by clicking on the link below:\n${resetUrl}\n\nThis link is valid for 30 minutes. If you did not request a password reset, please ignore this email.`,
    html: `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 580px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%); padding: 24px; text-align: center; color: white;">
          <h1 style="margin: 0; font-size: 24px; font-weight: 700;">EduMind AI</h1>
          <p style="margin: 6px 0 0; font-size: 14px; opacity: 0.9;">Password Reset Request</p>
        </div>
        
        <div style="padding: 32px 28px; color: #1e293b; line-height: 1.6;">
          <p style="font-size: 15px; margin-top: 0; color: #334155;">
            Hello,
          </p>
          <p style="font-size: 15px; color: #334155;">
            We received a request to reset your EduMind AI account password. Click the button below to set a new password:
          </p>
          
          <div style="text-align: center; margin: 32px 0;">
            <a href="${resetUrl}" style="display: inline-block; background-color: #0284c7; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 15px; padding: 14px 32px; border-radius: 8px; box-shadow: 0 4px 8px rgba(2, 132, 199, 0.25);">
              Reset My Password
            </a>
          </div>

          <p style="font-size: 13px; color: #64748b; margin-bottom: 8px;">
            Or copy and paste this link into your web browser:
          </p>
          <p style="font-size: 12px; color: #0284c7; word-break: break-all; background: #f8fafc; padding: 10px; border-radius: 6px; border: 1px solid #e2e8f0;">
            <a href="${resetUrl}" style="color: #0284c7; text-decoration: none;">${resetUrl}</a>
          </p>

          <p style="font-size: 13px; color: #94a3b8; margin-top: 24px;">
            This link is valid for <strong>30 minutes</strong>. If you did not request this change, please ignore this email and your password will remain unchanged.
          </p>
        </div>

        <div style="background-color: #f1f5f9; padding: 16px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0;">
          &copy; ${new Date().getFullYear()} EduMind AI Team. All rights reserved.
        </div>
      </div>
    `
  };

  const info = await transporter.sendMail(mailOptions);
  console.log(`[MailService] Password reset email sent to ${toEmail}: ${info.messageId}`);
  return info;
};

