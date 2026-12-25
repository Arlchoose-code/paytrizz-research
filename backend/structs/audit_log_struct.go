package structs

type AuditLogFilter struct {
	Module string `form:"module"`
	Action string `form:"action"`
}
