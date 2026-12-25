package structs

type MailLogFilter struct {
	Event     string `form:"event"`
	MailboxID uint64 `form:"mailbox_id"`
}
