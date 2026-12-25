package seeders

import (
	"encoding/json"
	"errors"
	"paytrizz-research-backend/models"

	"gorm.io/datatypes"
	"gorm.io/gorm"
)

func SeedEmailTemplates(db *gorm.DB) error {
	// NOTE: Use interpreted double-quoted strings for BodyText so newlines are real LF bytes (never literal "\n").
	templates := []struct {
		Key       string
		Name      string
		Subject   string
		BodyHTML  string
		BodyText  string
		Variables []string
	}{
		{
			Key:     "member_welcome_credentials",
			Name:    "Member Account Welcome & Temporary Password",
			Subject: "Welcome to PayTrizz Research | Your Account Is Ready",
			BodyHTML: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E5E2D9;border-radius:16px;background:#FFFFFF;">
<div style="background:#1D2023;color:#FCCF00;padding:16px 20px;border-radius:12px;font-weight:800;font-size:18px;">PayTrizz Research</div>
<h2 style="color:#1D2023;margin-top:24px;">Welcome, {{name}}</h2>
<p style="color:#3A3F44;line-height:1.6;">Your member account at PayTrizz Research has been created. Sign in using the temporary credentials below:</p>
<div style="background:#F7F6F2;border:1px solid #E5E2D9;border-left:4px solid #FCCF00;border-radius:8px;padding:16px;margin:20px 0;">
<p style="margin:4px 0;color:#1D2023;"><strong>Login Email:</strong> {{email}}</p>
<p style="margin:4px 0;color:#1D2023;"><strong>Initial Password:</strong> {{initial_password}}</p>
</div>
<p style="color:#3A3F44;line-height:1.6;">You will be required to set a new password (minimum 10 characters) immediately upon your first sign in.</p>
<p style="margin:24px 0;"><a href="{{login_url}}" style="background:#1D2023;color:#FFFFFF;font-weight:700;padding:12px 24px;border-radius:9999px;text-decoration:none;display:inline-block;">Sign In to Member Portal →</a></p>
</div>`,
			BodyText:  "Welcome to PayTrizz Research, {{name}}!\n\nYour member account is ready.\nLogin Email: {{email}}\nInitial Password: {{initial_password}}\n\nYou will be asked to change this password on your first sign in.\nSign in: {{login_url}}",
			Variables: []string{"name", "email", "initial_password", "login_url"},
		},
		{
			Key:     "admin_password_reset",
			Name:    "Admin-Initiated Password Reset",
			Subject: "Your PayTrizz Research Password Was Reset",
			BodyHTML: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E5E2D9;border-radius:16px;background:#FFFFFF;">
<div style="background:#1D2023;color:#FCCF00;padding:16px 20px;border-radius:12px;font-weight:800;font-size:18px;">PayTrizz Research Security</div>
<h2 style="color:#1D2023;margin-top:24px;">Password Reset by Administrator</h2>
<p style="color:#3A3F44;line-height:1.6;">Hello {{name}}, an administrator has reset your password and signed out all existing sessions. Use this temporary password to sign in and create a new one:</p>
<div style="background:#F7F6F2;border:1px solid #E5E2D9;border-left:4px solid #FCCF00;border-radius:8px;padding:16px;margin:20px 0;">
<p style="margin:4px 0;color:#1D2023;"><strong>Login Email:</strong> {{email}}</p>
<p style="margin:4px 0;color:#1D2023;"><strong>Initial Password:</strong> {{initial_password}}</p>
</div>
<p style="margin:24px 0;"><a href="{{login_url}}" style="background:#1D2023;color:#FFFFFF;font-weight:700;padding:12px 24px;border-radius:9999px;text-decoration:none;display:inline-block;">Sign In &amp; Change Password →</a></p>
</div>`,
			BodyText:  "Hello {{name}},\n\nAn administrator reset your PayTrizz Research password and revoked all active sessions.\nLogin Email: {{email}}\nInitial Password: {{initial_password}}\n\nSign in and set a new password: {{login_url}}",
			Variables: []string{"name", "email", "initial_password", "login_url"},
		},
		{
			Key:     "password_reset",
			Name:    "Self-Service Password Reset Link",
			Subject: "Reset Your PayTrizz Research Password",
			BodyHTML: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E5E2D9;border-radius:16px;background:#FFFFFF;">
<div style="background:#1D2023;color:#FCCF00;padding:16px 20px;border-radius:12px;font-weight:800;font-size:18px;">PayTrizz Research Security</div>
<h2 style="color:#1D2023;margin-top:24px;">Password Reset Request</h2>
<p style="color:#3A3F44;line-height:1.6;">Hello {{name}}, we received a request to reset your password. This link expires in 60 minutes:</p>
<p style="margin:24px 0;"><a href="{{reset_url}}" style="background:#1D2023;color:#FFFFFF;font-weight:700;padding:12px 24px;border-radius:9999px;text-decoration:none;display:inline-block;">Reset Password →</a></p>
<p style="color:#5A6068;font-size:13px;">If you did not request this, you can safely ignore this email.</p>
</div>`,
			BodyText:  "Hello {{name}},\n\nReset your PayTrizz Research password using the link below (expires in 60 minutes):\n{{reset_url}}\n\nIf you did not request this, ignore this message.",
			Variables: []string{"name", "reset_url"},
		},
		{
			Key:     "password_changed",
			Name:    "Password Changed Confirmation",
			Subject: "Your PayTrizz Research Password Was Changed",
			BodyHTML: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E5E2D9;border-radius:16px;background:#FFFFFF;">
<div style="background:#1D2023;color:#FCCF00;padding:16px 20px;border-radius:12px;font-weight:800;font-size:18px;">PayTrizz Research Security</div>
<h2 style="color:#1D2023;margin-top:24px;">Password Updated</h2>
<p style="color:#3A3F44;line-height:1.6;">Hello {{name}}, your password was updated on {{timestamp}} from IP {{ip}}. Other active sessions have been revoked.</p>
<p style="color:#5A6068;font-size:13px;">If this was not you, contact an administrator immediately.</p>
</div>`,
			BodyText:  "Hello {{name}},\n\nYour password was updated on {{timestamp}} from IP {{ip}}.\nIf this was not you, contact an administrator immediately.",
			Variables: []string{"name", "timestamp", "ip"},
		},
		{
			Key:     "inquiry_visitor_confirmation",
			Name:    "Inquiry Received Confirmation",
			Subject: "We Received Your Inquiry | {{ticket_code}}",
			BodyHTML: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E5E2D9;border-radius:16px;background:#FFFFFF;">
<div style="background:#1D2023;color:#FCCF00;padding:16px 20px;border-radius:12px;font-weight:800;font-size:18px;">PayTrizz Research</div>
<h2 style="color:#1D2023;margin-top:24px;">Thank you, {{name}}</h2>
<p style="color:#3A3F44;line-height:1.6;">Your message has been logged under tracking ticket <strong>{{ticket_code}}</strong>.</p>
<div style="background:#F7F6F2;border:1px solid #E5E2D9;border-radius:8px;padding:16px;margin:16px 0;">
<p style="margin:0 0 6px 0;color:#1D2023;"><strong>Subject:</strong> {{subject}}</p>
<p style="margin:0;color:#3A3F44;white-space:pre-line;">{{message}}</p>
</div>
<p style="color:#5A6068;font-size:13px;">Our team typically responds within 1–2 business days.</p>
</div>`,
			BodyText:  "Thank you, {{name}}.\n\nWe received your inquiry under ticket {{ticket_code}}.\nSubject: {{subject}}\n\n{{message}}\n\nOur team typically responds within 1-2 business days.",
			Variables: []string{"name", "ticket_code", "subject", "message"},
		},
		{
			Key:     "inquiry_admin_notification",
			Name:    "New Inquiry Alert (Optional)",
			Subject: "[Inquiry {{ticket_code}}] {{subject}}",
			BodyHTML: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E5E2D9;border-radius:16px;background:#FFFFFF;">
<div style="background:#1D2023;color:#FCCF00;padding:16px 20px;border-radius:12px;font-weight:800;font-size:18px;">New Lab Inquiry</div>
<h2 style="color:#1D2023;margin-top:20px;">{{name}} ({{email}})</h2>
<p style="color:#5A6068;font-size:13px;margin:4px 0;">Ticket: <strong>{{ticket_code}}</strong> | Topic: {{topic}}</p>
<div style="background:#F7F6F2;border:1px solid #E5E2D9;border-radius:8px;padding:16px;margin:16px 0;">
<p style="margin:0 0 6px 0;color:#1D2023;"><strong>{{subject}}</strong></p>
<p style="margin:0;color:#3A3F44;white-space:pre-line;">{{message}}</p>
</div>
<p style="margin:20px 0;"><a href="{{admin_url}}" style="background:#1D2023;color:#FFFFFF;font-weight:700;padding:10px 22px;border-radius:9999px;text-decoration:none;display:inline-block;">Open in Admin Inquiries →</a></p>
</div>`,
			BodyText:  "New Inquiry [{{ticket_code}}]\nTopic: {{topic}}\nFrom: {{name}} ({{email}})\nSubject: {{subject}}\n\n{{message}}\n\nReview: {{admin_url}}",
			Variables: []string{"ticket_code", "topic", "name", "email", "subject", "message", "admin_url"},
		},
		{
			Key:     "content_submitted_admin_notification",
			Name:    "Content Submitted for Review",
			Subject: "[Review Queue] {{entity_type}} submitted by {{author_name}}",
			BodyHTML: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E5E2D9;border-radius:16px;background:#FFFFFF;">
<div style="background:#1D2023;color:#FCCF00;padding:16px 20px;border-radius:12px;font-weight:800;font-size:18px;">Approval Required</div>
<p style="color:#3A3F44;line-height:1.6;margin-top:20px;"><strong>{{author_name}}</strong> submitted a {{entity_type}} for review: <strong>{{title}}</strong>.</p>
<p style="margin:20px 0;"><a href="{{approvals_url}}" style="background:#1D2023;color:#FFFFFF;font-weight:700;padding:10px 22px;border-radius:9999px;text-decoration:none;display:inline-block;">Open Approvals Queue →</a></p>
</div>`,
			BodyText:  "Approval Required\n{{author_name}} submitted a {{entity_type}}: {{title}}\n\nOpen Queue: {{approvals_url}}",
			Variables: []string{"entity_type", "author_name", "title", "approvals_url"},
		},
		{
			Key:     "content_approved",
			Name:    "Content Approved Notification",
			Subject: "Approved & Published: {{title}}",
			BodyHTML: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E5E2D9;border-radius:16px;background:#FFFFFF;">
<div style="background:#1D2023;color:#FCCF00;padding:16px 20px;border-radius:12px;font-weight:800;font-size:18px;">Published</div>
<p style="color:#3A3F44;line-height:1.6;margin-top:20px;">Hello {{name}}, your {{entity_type}} <strong>{{title}}</strong> has been approved and is now live.</p>
<p style="margin:20px 0;"><a href="{{public_url}}" style="background:#1D2023;color:#FFFFFF;font-weight:700;padding:10px 22px;border-radius:9999px;text-decoration:none;display:inline-block;">View Live →</a></p>
</div>`,
			BodyText:  "Hello {{name}},\n\nYour {{entity_type}} \"{{title}}\" is now live:\n{{public_url}}",
			Variables: []string{"name", "entity_type", "title", "public_url"},
		},
		{
			Key:     "content_rejected",
			Name:    "Content Revision Requested",
			Subject: "Revision Requested: {{title}}",
			BodyHTML: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E5E2D9;border-radius:16px;background:#FFFFFF;">
<div style="background:#1D2023;color:#FCCF00;padding:16px 20px;border-radius:12px;font-weight:800;font-size:18px;">Revision Requested</div>
<p style="color:#3A3F44;line-height:1.6;margin-top:20px;">Hello {{name}}, your {{entity_type}} <strong>{{title}}</strong> needs updates before publishing.</p>
<div style="background:#F7F6F2;border-left:4px solid #FCCF00;border-radius:8px;padding:14px;margin:16px 0;">
<p style="margin:0;color:#1D2023;"><strong>Reviewer note:</strong> {{review_note}}</p>
</div>
<p style="margin:20px 0;"><a href="{{edit_url}}" style="background:#1D2023;color:#FFFFFF;font-weight:700;padding:10px 22px;border-radius:9999px;text-decoration:none;display:inline-block;">Open Member Portal →</a></p>
</div>`,
			BodyText:  "Hello {{name}},\n\nYour {{entity_type}} \"{{title}}\" requires revisions.\nReviewer note: {{review_note}}\n\nEdit in portal: {{edit_url}}",
			Variables: []string{"name", "entity_type", "title", "review_note", "edit_url"},
		},
		{
			Key:     "new_device_login",
			Name:    "New Device or IP Login Alert",
			Subject: "New Sign-In to Your PayTrizz Research Account",
			BodyHTML: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E5E2D9;border-radius:16px;background:#FFFFFF;">
<div style="background:#1D2023;color:#FCCF00;padding:16px 20px;border-radius:12px;font-weight:800;font-size:18px;">PayTrizz Research Security</div>
<h2 style="color:#1D2023;margin-top:24px;">New sign-in detected</h2>
<p style="color:#3A3F44;line-height:1.6;">Hello {{name}}, your account was just accessed from a device or IP address we have not seen recently:</p>
<div style="background:#F7F6F2;border:1px solid #E5E2D9;border-left:4px solid #FCCF00;border-radius:8px;padding:16px;margin:20px 0;">
<p style="margin:4px 0;color:#1D2023;"><strong>Time:</strong> {{timestamp}}</p>
<p style="margin:4px 0;color:#1D2023;"><strong>IP Address:</strong> {{ip}}</p>
<p style="margin:4px 0;color:#1D2023;"><strong>Device / Browser:</strong> {{user_agent}}</p>
</div>
<p style="color:#3A3F44;line-height:1.6;">If this was you, no action is needed. If you do not recognize this sign-in, review and revoke your active sessions immediately:</p>
<p style="margin:24px 0;"><a href="{{sessions_url}}" style="background:#1D2023;color:#FFFFFF;font-weight:700;padding:12px 24px;border-radius:9999px;text-decoration:none;display:inline-block;">Review Active Sessions</a></p>
</div>`,
			BodyText:  "Hello {{name}},\n\nA new sign-in was detected on your PayTrizz Research account:\nTime: {{timestamp}}\nIP Address: {{ip}}\nDevice: {{user_agent}}\n\nIf this was not you, revoke your active sessions here:\n{{sessions_url}}",
			Variables: []string{"name", "timestamp", "ip", "user_agent", "sessions_url"},
		},
		{
			Key:     "login_2fa_otp",
			Name:    "Login Two-Factor Verification Code",
			Subject: "Your PayTrizz Research Verification Code: {{code}}",
			BodyHTML: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E5E2D9;border-radius:16px;background:#FFFFFF;">
<div style="background:#1D2023;color:#FCCF00;padding:16px 20px;border-radius:12px;font-weight:800;font-size:18px;">PayTrizz Research Security</div>
<h2 style="color:#1D2023;margin-top:24px;">Your 6-digit verification code</h2>
<p style="color:#3A3F44;line-height:1.6;">Hello {{name}}, enter this code to complete your verification (valid for {{expires_minutes}} minutes):</p>
<div style="background:#F7F6F2;border:1px solid #E5E2D9;border-left:4px solid #FCCF00;border-radius:10px;padding:20px;margin:20px 0;text-align:center;">
<span style="font-family:monospace;font-size:32px;letter-spacing:8px;font-weight:700;color:#1D2023;">{{code}}</span>
</div>
<p style="color:#5A6068;font-size:13px;">Requested from IP {{ip}}. If you did not request this code, change your password right away.</p>
</div>`,
			BodyText:  "Hello {{name}},\n\nYour PayTrizz Research verification code is: {{code}}\nThis code expires in {{expires_minutes}} minutes.\nRequested from IP: {{ip}}\n\nIf you did not request this, change your password immediately.",
			Variables: []string{"name", "code", "expires_minutes", "ip"},
		},
	}

	for _, t := range templates {
		var existing models.EmailTemplate
		err := db.Where("`key` = ?", t.Key).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		varsJSON, _ := json.Marshal(t.Variables)
		rec := models.EmailTemplate{
			Key:           t.Key,
			Name:          t.Name,
			Subject:       t.Subject,
			BodyHTML:      t.BodyHTML,
			BodyText:      t.BodyText,
			VariablesJSON: datatypes.JSON(varsJSON),
			IsActive:      true,
		}
		if err := db.Create(&rec).Error; err != nil {
			return err
		}
	}
	return nil
}
