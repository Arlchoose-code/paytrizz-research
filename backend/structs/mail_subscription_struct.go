package structs

type MailSubscriptionFilter struct {
	MailboxID uint64 `form:"mailbox_id"`
	Status    string `form:"status"`
}
