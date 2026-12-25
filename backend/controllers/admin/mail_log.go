package admin

import (
	"bytes"
	"encoding/csv"
	"net/http"
	"strconv"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type MailLogController struct {
	db *gorm.DB
}

func NewMailLogController(db *gorm.DB) *MailLogController {
	return &MailLogController{db: db}
}

func (ctrl *MailLogController) filteredQuery(c *gin.Context) *gorm.DB {
	q := ctrl.db.Model(&models.MailLog{}).Preload("Actor")
	if ev := c.Query("event"); ev != "" && ev != "all" {
		q = q.Where("event = ?", ev)
	}
	if mb := c.Query("mailbox_id"); mb != "" {
		if id, err := strconv.ParseUint(mb, 10, 64); err == nil && id > 0 {
			q = q.Where("mailbox_id = ?", id)
		}
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(mailbox_address LIKE ? OR event LIKE ? OR ip LIKE ?)", term, term, term)
	}
	return q
}

func (ctrl *MailLogController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 25)
	q := ctrl.filteredQuery(c)
	var total int64
	q.Count(&total)
	var items []models.MailLog
	q.Order("id DESC").Offset(offset).Limit(perPage).Find(&items)
	helpers.RespondPaginated(c, "Get mail logs success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *MailLogController) ExportCSV(c *gin.Context) {
	var items []models.MailLog
	ctrl.filteredQuery(c).Order("id DESC").Limit(10000).Find(&items)

	var buf bytes.Buffer
	w := csv.NewWriter(&buf)
	_ = w.Write([]string{"id", "created_at", "event", "actor_email", "mailbox_address", "ip", "user_agent", "meta"})
	for _, it := range items {
		actorEmail := ""
		if it.Actor != nil {
			actorEmail = it.Actor.Email
		}
		_ = w.Write([]string{
			strconv.FormatUint(it.ID, 10),
			it.CreatedAt.Format("2006-01-02 15:04:05"),
			helpers.NeutralizeCSVCell(it.Event),
			helpers.NeutralizeCSVCell(actorEmail),
			helpers.NeutralizeCSVCell(it.MailboxAddress),
			helpers.NeutralizeCSVCell(it.IP),
			helpers.NeutralizeCSVCell(it.UserAgent),
			helpers.NeutralizeCSVCell(string(it.MetaJSON)),
		})
	}
	w.Flush()
	if err := w.Error(); err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate CSV")
		return
	}
	c.Header("Content-Disposition", `attachment; filename="mail_audit_logs.csv"`)
	c.Data(http.StatusOK, "text/csv; charset=utf-8", buf.Bytes())
}
