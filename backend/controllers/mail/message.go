package mail

import (
	"fmt"
	"io"
	"net/http"
	"strconv"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
)

type MessageController struct {
	mailService    *services.MailService
	mailboxService *services.MailboxService
	outboundSvc    *services.MailOutboundService
	sseHub         *services.SSEHub
}

func NewMessageController(mailSvc *services.MailService, mailboxSvc *services.MailboxService, outboundSvc *services.MailOutboundService, sseHub *services.SSEHub) *MessageController {
	return &MessageController{mailService: mailSvc, mailboxService: mailboxSvc, outboundSvc: outboundSvc, sseHub: sseHub}
}

func (ctrl *MessageController) scopedIDs(c *gin.Context) ([]uint64, bool) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		return nil, false
	}
	ids, err := ctrl.mailboxService.AccessibleMailboxIDs(uid, helpers.IsAdmin(c))
	if err != nil {
		return nil, false
	}
	if mb := c.Query("mailbox_id"); mb != "" {
		reqID, err := strconv.ParseUint(mb, 10, 64)
		if err == nil && reqID > 0 {
			for _, id := range ids {
				if id == reqID {
					return []uint64{reqID}, true
				}
			}
			return []uint64{}, true
		}
	}
	return ids, true
}

func (ctrl *MessageController) Counts(c *gin.Context) {
	ids, ok := ctrl.scopedIDs(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Folder counts", ctrl.mailService.GetFolderCounts(ids))
}

func (ctrl *MessageController) Index(c *gin.Context) {
	ids, ok := ctrl.scopedIDs(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	page, perPage, _ := helpers.ParsePagination(c, 30)
	var labelID uint64
	if l := c.Query("label_id"); l != "" {
		labelID, _ = strconv.ParseUint(l, 10, 64)
	}
	msgs, total, err := ctrl.mailService.ListMessages(ids, c.DefaultQuery("folder", "inbox"), c.Query("search"), labelID, page, perPage)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load messages")
		return
	}
	helpers.RespondPaginated(c, "Messages", helpers.BuildPaginated(page, perPage, total, msgs))
}

func (ctrl *MessageController) Show(c *gin.Context) {
	ids, ok := ctrl.scopedIDs(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid message ID")
		return
	}
	msg, err := ctrl.mailService.GetMessageDetail(ids, id, c.Query("mark_read") != "0")
	if err != nil {
		helpers.RespondError(c, http.StatusNotFound, err.Error())
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Message detail", msg)
}

func (ctrl *MessageController) Compose(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	ids, _ := ctrl.mailboxService.AccessibleMailboxIDs(uid, helpers.IsAdmin(c))
	var req structs.MailComposeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	msg, err := ctrl.outboundSvc.ComposeOrSend(uid, ids, nil, req)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	helpers.RespondSuccess(c, http.StatusCreated, "Message saved", msg)
}

func (ctrl *MessageController) UpdateDraft(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	ids, _ := ctrl.mailboxService.AccessibleMailboxIDs(uid, helpers.IsAdmin(c))
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid message ID")
		return
	}
	var req structs.MailComposeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	msg, err := ctrl.outboundSvc.ComposeOrSend(uid, ids, &id, req)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Draft updated", msg)
}

func (ctrl *MessageController) UndoSend(c *gin.Context) {
	ids, _ := ctrl.scopedIDs(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid message ID")
		return
	}
	if err := ctrl.outboundSvc.UndoSend(ids, id); err != nil {
		helpers.RespondError(c, http.StatusConflict, err.Error())
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Send canceled and moved back to Drafts", nil)
}

func (ctrl *MessageController) Move(c *gin.Context) {
	ids, _ := ctrl.scopedIDs(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid message ID")
		return
	}
	var req structs.MailMoveRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if err := ctrl.mailService.MoveFolder(ids, id, req.Folder); err != nil {
		helpers.RespondError(c, http.StatusNotFound, err.Error())
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Message moved", nil)
}

func (ctrl *MessageController) Star(c *gin.Context) {
	ids, _ := ctrl.scopedIDs(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid message ID")
		return
	}
	var req structs.MailStarRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if err := ctrl.mailService.SetStar(ids, id, req.IsStarred); err != nil {
		helpers.RespondError(c, http.StatusNotFound, err.Error())
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Updated", nil)
}

func (ctrl *MessageController) Read(c *gin.Context) {
	ids, _ := ctrl.scopedIDs(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid message ID")
		return
	}
	var req structs.MailReadRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if err := ctrl.mailService.SetRead(ids, id, req.IsRead); err != nil {
		helpers.RespondError(c, http.StatusNotFound, err.Error())
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Updated", nil)
}

func (ctrl *MessageController) Snooze(c *gin.Context) {
	ids, _ := ctrl.scopedIDs(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid message ID")
		return
	}
	var req structs.MailSnoozeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	var until *time.Time
	if req.Until != nil && *req.Until != "" {
		t, err := time.Parse(time.RFC3339, *req.Until)
		if err != nil {
			helpers.RespondError(c, http.StatusBadRequest, "Invalid snooze timestamp")
			return
		}
		until = &t
	}
	if err := ctrl.mailService.Snooze(ids, id, until); err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Snooze updated", nil)
}

func (ctrl *MessageController) Destroy(c *gin.Context) {
	ids, _ := ctrl.scopedIDs(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid message ID")
		return
	}
	if err := ctrl.mailService.Destroy(ids, id); err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Message permanently deleted", nil)
}

// Stream provides user/admin-scoped SSE events and terminates cleanly when the client disconnects.
func (ctrl *MessageController) Stream(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	c.Header("Content-Type", "text/event-stream")
	c.Header("Cache-Control", "no-cache, no-transform")
	c.Header("Connection", "keep-alive")

	ch, unregister := ctrl.sseHub.Register(uid, helpers.IsAdmin(c))
	defer unregister()

	_, _ = io.WriteString(c.Writer, "event: connected\ndata: {\"ok\":true}\n\n")
	c.Writer.Flush()

	ctx := c.Request.Context()
	c.Stream(func(w io.Writer) bool {
		select {
		case msg, open := <-ch:
			if !open {
				return false
			}
			_, err := fmt.Fprintf(w, "%s", msg)
			return err == nil
		case <-ctx.Done():
			return false
		}
	})
}
