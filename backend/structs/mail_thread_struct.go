package structs

type MailThreadSummary struct {
	ID            uint64 `json:"id"`
	MailboxID     uint64 `json:"mailbox_id"`
	SubjectNorm   string `json:"subject_norm"`
	MessageCount  int    `json:"message_count"`
}
