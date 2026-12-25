package mail

import (
	"fmt"
	"net/http"
	"strconv"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type LabelController struct {
	db             *gorm.DB
	mailboxService *services.MailboxService
}

func NewLabelController(db *gorm.DB, mailboxSvc *services.MailboxService) *LabelController {
	return &LabelController{db: db, mailboxService: mailboxSvc}
}

func (ctrl *LabelController) ownerKey(c *gin.Context) string {
	if helpers.IsAdmin(c) {
		return "company"
	}
	uid, _ := helpers.GetUserID(c)
	return fmt.Sprintf("user:%d", uid)
}

func (ctrl *LabelController) Index(c *gin.Context) {
	var items []models.MailLabel
	ctrl.db.Where("owner_key = ?", ctrl.ownerKey(c)).Order("name ASC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "Labels", items)
}

func (ctrl *LabelController) Store(c *gin.Context) {
	var req structs.CreateMailLabelRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	color := req.Color
	if color == "" {
		color = "#FCCF00"
	}
	lbl := models.MailLabel{OwnerKey: ctrl.ownerKey(c), Name: helpers.StripCRLF(req.Name), Color: color}
	if err := ctrl.db.Create(&lbl).Error; err != nil {
		helpers.RespondError(c, http.StatusConflict, "Label with this name already exists")
		return
	}
	helpers.RespondSuccess(c, http.StatusCreated, "Label created", lbl)
}

func (ctrl *LabelController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid label ID")
		return
	}
	var lbl models.MailLabel
	if err := ctrl.db.Where("id = ? AND owner_key = ?", id, ctrl.ownerKey(c)).First(&lbl).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Label not found")
		return
	}
	var req structs.UpdateMailLabelRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if req.Name != nil {
		lbl.Name = helpers.StripCRLF(*req.Name)
	}
	if req.Color != nil {
		lbl.Color = *req.Color
	}
	if err := ctrl.db.Save(&lbl).Error; err != nil {
		helpers.RespondError(c, http.StatusConflict, "Label name already exists")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Label updated", lbl)
}

func (ctrl *LabelController) Destroy(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid label ID")
		return
	}
	ctrl.db.Where("id = ? AND owner_key = ?", id, ctrl.ownerKey(c)).Delete(&models.MailLabel{})
	helpers.RespondSuccess(c, http.StatusOK, "Label deleted", nil)
}

func (ctrl *LabelController) Assign(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	ids, _ := ctrl.mailboxService.AccessibleMailboxIDs(uid, helpers.IsAdmin(c))
	msgID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid message ID")
		return
	}
	var msg models.MailMessage
	if err := ctrl.db.Where("id = ? AND mailbox_id IN ?", msgID, ids).First(&msg).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Message not found")
		return
	}
	var req structs.AssignMailLabelsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	unique := map[uint64]bool{}
	var dedup []uint64
	for _, lid := range req.LabelIDs {
		if lid > 0 && !unique[lid] {
			unique[lid] = true
			dedup = append(dedup, lid)
		}
	}
	if len(dedup) > 0 {
		var cnt int64
		ctrl.db.Model(&models.MailLabel{}).Where("id IN ? AND owner_key = ?", dedup, ctrl.ownerKey(c)).Count(&cnt)
		if int(cnt) != len(dedup) {
			helpers.RespondError(c, http.StatusBadRequest, "Invalid label selection")
			return
		}
	}
	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("message_id = ?", msg.ID).Delete(&models.MailMessageLabel{}).Error; err != nil {
			return err
		}
		for _, lid := range dedup {
			if err := tx.Create(&models.MailMessageLabel{MessageID: msg.ID, LabelID: lid}).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to update labels")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Labels updated", nil)
}
