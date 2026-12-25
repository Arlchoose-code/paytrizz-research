package structs

type MailAttachmentDTO struct {
	ID           uint64 `json:"id"`
	OriginalName string `json:"original_name"`
	Mime         string `json:"mime"`
	SizeBytes    int64  `json:"size_bytes"`
}
