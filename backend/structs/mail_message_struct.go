package structs

import "paytrizz-research-backend/models"

type MailComposeRequest struct {
	MailboxID     uint64                 `json:"mailbox_id" binding:"required,gt=0"`
	To            []models.MailAddressJSON `json:"to" binding:"max=50"`
	Cc            []models.MailAddressJSON `json:"cc" binding:"max=50"`
	Bcc           []models.MailAddressJSON `json:"bcc" binding:"max=50"`
	Subject       string                 `json:"subject" binding:"max=500"`
	BodyText      string                 `json:"body_text" binding:"max=200000"`
	BodyHTML      *string                `json:"body_html"`
	InReplyTo     *string                `json:"in_reply_to" binding:"omitempty,max=255"`
	ReferencesHDR *string                `json:"references_hdr" binding:"omitempty,max=2000"`
	AttachmentIDs []uint64               `json:"attachment_ids" binding:"max=20"`
	SaveAsDraft   bool                   `json:"save_as_draft"`
	ScheduledAt   *string                `json:"scheduled_at"`
}

type MailMoveRequest struct {
	Folder string `json:"folder" binding:"required,oneof=inbox archive sent drafts spam trash"`
}

type MailReadRequest struct {
	IsRead bool `json:"is_read"`
}

type MailStarRequest struct {
	IsStarred bool `json:"is_starred"`
}

type MailSnoozeRequest struct {
	Until *string `json:"until"`
}

type MailFolderCountsResponse struct {
	Inbox     int `json:"inbox"`
	Starred   int `json:"starred"`
	Snoozed   int `json:"snoozed"`
	Sent      int `json:"sent"`
	Drafts    int `json:"drafts"`
	Scheduled int `json:"scheduled"`
	Archive   int `json:"archive"`
	AllMail   int `json:"all_mail"`
	Spam      int `json:"spam"`
	Trash     int `json:"trash"`
}
