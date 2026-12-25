package models

type MailMessageLabel struct {
	MessageID uint64 `gorm:"primaryKey" json:"message_id"`
	LabelID   uint64 `gorm:"primaryKey" json:"label_id"`

	Message *MailMessage `gorm:"foreignKey:MessageID;constraint:OnDelete:CASCADE;" json:"-"`
	Label   *MailLabel   `gorm:"foreignKey:LabelID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (MailMessageLabel) TableName() string { return "mail_message_labels" }
