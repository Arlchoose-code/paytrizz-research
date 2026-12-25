package models

import "time"

type ReservedMailName struct {
	ID        uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	LocalPart string    `gorm:"type:varchar(64);uniqueIndex;not null" json:"local_part"`
	Reason    string    `gorm:"type:varchar(200)" json:"reason"`
	CreatedBy *uint64   `gorm:"index" json:"created_by"`
	CreatedAt time.Time `json:"created_at"`
}

func (ReservedMailName) TableName() string { return "reserved_mail_names" }
