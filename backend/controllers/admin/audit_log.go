package admin

import (
	"encoding/csv"
	"net/http"
	"strconv"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type AuditLogController struct {
	db *gorm.DB
}

func NewAuditLogController(db *gorm.DB) *AuditLogController {
	return &AuditLogController{db: db}
}

func (ctrl *AuditLogController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 25)
	q := ctrl.db.Model(&models.AuditLog{}).Preload("Actor")
	if mod := c.Query("module"); mod != "" && mod != "all" {
		q = q.Where("module = ?", mod)
	}
	if act := c.Query("action"); act != "" && act != "all" {
		q = q.Where("action = ?", act)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(description LIKE ? OR module LIKE ? OR action LIKE ?)", term, term, term)
	}
	var total int64
	q.Count(&total)
	var items []models.AuditLog
	q.Order("id DESC").Offset(offset).Limit(perPage).Find(&items)
	helpers.RespondPaginated(c, "Get audit logs success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *AuditLogController) ExportCSV(c *gin.Context) {
	q := ctrl.db.Model(&models.AuditLog{}).Preload("Actor")
	if mod := c.Query("module"); mod != "" && mod != "all" {
		q = q.Where("module = ?", mod)
	}
	if act := c.Query("action"); act != "" && act != "all" {
		q = q.Where("action = ?", act)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(description LIKE ? OR module LIKE ? OR action LIKE ?)", term, term, term)
	}
	var items []models.AuditLog
	q.Order("id DESC").Limit(5000).Find(&items)

	c.Header("Content-Type", "text/csv; charset=utf-8")
	c.Header("Content-Disposition", `attachment; filename="audit-logs.csv"`)
	w := csv.NewWriter(c.Writer)
	_ = w.Write([]string{"Timestamp", "Actor", "Module", "Action", "EntityType", "EntityID", "Description", "IP"})
	for _, l := range items {
		actor := "system"
		if l.Actor != nil {
			actor = l.Actor.Email
		}
		eid := ""
		if l.EntityID != nil {
			eid = strconv.FormatUint(*l.EntityID, 10)
		}
		_ = w.Write([]string{
			helpers.NeutralizeCSVCell(l.CreatedAt.Format(time.RFC3339)),
			helpers.NeutralizeCSVCell(actor),
			helpers.NeutralizeCSVCell(l.Module),
			helpers.NeutralizeCSVCell(l.Action),
			helpers.NeutralizeCSVCell(l.EntityType),
			helpers.NeutralizeCSVCell(eid),
			helpers.NeutralizeCSVCell(l.Description),
			helpers.NeutralizeCSVCell(l.IP),
		})
	}
	w.Flush()
	c.Status(http.StatusOK)
}
