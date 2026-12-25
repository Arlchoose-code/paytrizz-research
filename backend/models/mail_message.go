package models

import "time"

const (
	MailDirectionInbound  = "inbound"
	MailDirectionOutbound = "outbound"
	MailDirectionInternal = "internal"

	MailFolderInbox   = "inbox"
	MailFolderArchive = "archive"
	MailFolderSent    = "sent"
	MailFolderDrafts  = "drafts"
	MailFolderSpam    = "spam"
	MailFolderTrash   = "trash"

	MailStateReceived  = "received"
	MailStateDraft     = "draft"
	MailStateQueued    = "queued"
	MailStateScheduled = "scheduled"
	MailStateSent      = "sent"
	MailStateFailed    = "failed"

	MailDeliveryPending    = "pending"
	MailDeliveryDelivered  = "delivered"
	MailDeliveryBounced    = "bounced"
	MailDeliveryComplained = "complained"
	MailDeliveryFailed     = "failed"
)

type MailMessage struct {
	ID             uint64          `gorm:"primaryKey;autoIncrement" json:"id"`
	MailboxID      uint64          `gorm:"not null;index:idx_mail_box_folder,priority:1" json:"mailbox_id"`
	ThreadID       *uint64         `gorm:"index" json:"thread_id"`
	Direction      string          `gorm:"type:varchar(20);not null" json:"direction"`
	Folder         string          `gorm:"type:varchar(20);not null;default:'inbox';index:idx_mail_box_folder,priority:2" json:"folder"`
	State          string          `gorm:"type:varchar(20);not null;default:'received';index" json:"state"`
	RFCMessageID   *string         `gorm:"type:varchar(255);index" json:"rfc_message_id"`
	InReplyTo      *string         `gorm:"type:varchar(255);index" json:"in_reply_to"`
	ReferencesHDR  *string         `gorm:"type:text" json:"references_hdr"`
	SESMessageID   *string         `gorm:"type:varchar(190);index" json:"ses_message_id"`
	FromAddress    string          `gorm:"type:varchar(190);not null;index" json:"from_address"`
	FromName       string          `gorm:"type:varchar(160)" json:"from_name"`
	ReplyToJSON    MailAddressList `gorm:"type:json" json:"reply_to_json"`
	ToJSON         MailAddressList `gorm:"type:json" json:"to_json"`
	CcJSON         MailAddressList `gorm:"type:json" json:"cc_json"`
	BccJSON        MailAddressList `gorm:"type:json" json:"bcc_json"`
	Subject        string          `gorm:"type:varchar(500);not null" json:"subject"`
	Snippet        string          `gorm:"type:varchar(255)" json:"snippet"`
	BodyText       string          `gorm:"type:longtext" json:"body_text"`
	BodyHTML       *string         `gorm:"type:longtext" json:"body_html"`
	HasAttachments bool            `gorm:"not null;default:false" json:"has_attachments"`
	IsRead         bool            `gorm:"not null;default:false;index" json:"is_read"`
	IsStarred      bool            `gorm:"not null;default:false;index" json:"is_starred"`
	SnoozedUntil   *time.Time      `gorm:"index" json:"snoozed_until"`
	ScheduledAt    *time.Time      `gorm:"index" json:"scheduled_at"`
	SendAfter      *time.Time      `gorm:"index" json:"send_after"`
	DeliveryStatus string          `gorm:"type:varchar(20);not null;default:'pending';index" json:"delivery_status"`
	RetryAttempts  int             `gorm:"not null;default:0" json:"retry_attempts"`
	LastError      *string         `gorm:"type:text" json:"last_error"`
	SortAt         time.Time       `gorm:"not null;index" json:"sort_at"`
	SentAt         *time.Time      `json:"sent_at"`
	ReceivedAt     *time.Time      `json:"received_at"`
	CreatedAt      time.Time       `json:"created_at"`
	UpdatedAt      time.Time       `json:"updated_at"`

	Mailbox        *Mailbox         `gorm:"foreignKey:MailboxID;constraint:OnDelete:CASCADE;" json:"mailbox,omitempty"`
	Attachments    []MailAttachment `gorm:"foreignKey:MessageID" json:"attachments,omitempty"`
	Labels         []MailLabel      `gorm:"many2many:mail_message_labels;joinForeignKey:MessageID;joinReferences:LabelID" json:"labels,omitempty"`
	ThreadMessages []MailMessage    `gorm:"-" json:"thread_messages,omitempty"`
}

func (MailMessage) TableName() string { return "mail_messages" }
