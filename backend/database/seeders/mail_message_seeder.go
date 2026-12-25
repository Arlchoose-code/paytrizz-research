package seeders

import (
	"paytrizz-research-backend/models"
	"time"

	"gorm.io/gorm"
)

func SeedMailMessages(db *gorm.DB) error {
	var count int64
	db.Model(&models.MailMessage{}).Count(&count)
	if count > 0 {
		return nil
	}

	now := time.Now()
	var adminBox, helloBox, syahrulBox models.Mailbox
	db.Where("local_part = ? AND owner_type = ?", "admin", models.MailboxOwnerCompany).First(&adminBox)
	db.Where("local_part = ? AND owner_type = ?", "hello", models.MailboxOwnerCompany).First(&helloBox)
	db.Where("local_part = ? AND owner_type = ?", "syahrul", models.MailboxOwnerMember).First(&syahrulBox)

	if adminBox.ID > 0 {
		html := "<p>Hello PayTrizz Research team,</p><p>We would like to discuss deploying a compact reasoning model internally.</p><p>Best regards,<br>Elena Rostova</p>"
		th := models.MailThread{MailboxID: adminBox.ID, SubjectNorm: "Research Deployment Inquiry", LastMessageAt: now, MessageCount: 1}
		db.Create(&th)
		msg := models.MailMessage{
			MailboxID:      adminBox.ID,
			ThreadID:       &th.ID,
			Direction:      models.MailDirectionInbound,
			Folder:         models.MailFolderInbox,
			State:          models.MailStateReceived,
			FromAddress:    "elena@northstar.io",
			FromName:       "Elena Rostova",
			ReplyToJSON:    models.MailAddressList{{Name: "Elena Rostova", Address: "elena@northstar.io"}},
			ToJSON:         models.MailAddressList{{Name: "PayTrizz Operations", Address: adminBox.Address}},
			Subject:        "Research Deployment Inquiry",
			Snippet:        "Hello PayTrizz Research team, We would like to discuss deploying a compact reasoning model internally.",
			BodyText:       "Hello PayTrizz Research team,\n\nWe would like to discuss deploying a compact reasoning model internally.\n\nBest regards,\nElena Rostova",
			BodyHTML:       &html,
			IsRead:         false,
			IsStarred:      true,
			DeliveryStatus: models.MailDeliveryDelivered,
			SortAt:         now,
			ReceivedAt:     &now,
		}
		db.Create(&msg)

		sentTime := now.Add(-2 * time.Hour)
		sentHTML := "<p>Thank you for reaching out. Let us schedule a technical walkthrough this week.</p>"
		sent := models.MailMessage{
			MailboxID:      helloBox.ID,
			Direction:      models.MailDirectionOutbound,
			Folder:         models.MailFolderSent,
			State:          models.MailStateSent,
			FromAddress:    helloBox.Address,
			FromName:       helloBox.DisplayName,
			ToJSON:         models.MailAddressList{{Address: "partner@example.org"}},
			Subject:        "Re: Applied Engineering Scope",
			Snippet:        "Thank you for reaching out. Let us schedule a technical walkthrough this week.",
			BodyText:       "Thank you for reaching out. Let us schedule a technical walkthrough this week.",
			BodyHTML:       &sentHTML,
			IsRead:         true,
			DeliveryStatus: models.MailDeliveryDelivered,
			SortAt:         sentTime,
			SentAt:         &sentTime,
		}
		if helloBox.ID > 0 {
			db.Create(&sent)
		}
	}

	if syahrulBox.ID > 0 {
		html := "<p>Hi Syahrul,</p><p>Here are the latest benchmark notes for <strong>Noe-1</strong> before our release post.</p>"
		th := models.MailThread{MailboxID: syahrulBox.ID, SubjectNorm: "Noe-1 Benchmark Notes", LastMessageAt: now, MessageCount: 1}
		db.Create(&th)
		db.Create(&models.MailMessage{
			MailboxID:      syahrulBox.ID,
			ThreadID:       &th.ID,
			Direction:      models.MailDirectionInternal,
			Folder:         models.MailFolderInbox,
			State:          models.MailStateReceived,
			FromAddress:    "nadia@paytrizz.com",
			FromName:       "Nadia Kusuma",
			ToJSON:         models.MailAddressList{{Name: "Syahrul Haryono", Address: syahrulBox.Address}},
			Subject:        "Noe-1 Benchmark Notes",
			Snippet:        "Hi Syahrul, Here are the latest benchmark notes for Noe-1 before our release post.",
			BodyText:       "Hi Syahrul,\n\nHere are the latest benchmark notes for Noe-1 before our release post.",
			BodyHTML:       &html,
			IsRead:         false,
			DeliveryStatus: models.MailDeliveryDelivered,
			SortAt:         now,
			ReceivedAt:     &now,
		})
	}
	return nil
}
