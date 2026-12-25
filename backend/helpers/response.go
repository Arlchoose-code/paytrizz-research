package helpers

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
)

func RespondSuccess(c *gin.Context, status int, message string, data interface{}) {
	c.JSON(status, structs.APIResponse{
		Success: true,
		Message: message,
		Data:    data,
	})
}

func RespondPaginated(c *gin.Context, message string, data structs.PaginatedData) {
	c.JSON(http.StatusOK, structs.APIResponse{
		Success: true,
		Message: message,
		Data:    data,
	})
}

func RespondError(c *gin.Context, status int, message string) {
	c.JSON(status, structs.APIResponse{
		Success: false,
		Message: message,
	})
}

func RespondValidationError(c *gin.Context, err error) {
	errs := make(map[string][]string)
	var ve validator.ValidationErrors
	if errors.As(err, &ve) {
		for _, fe := range ve {
			field := strings.ToLower(fe.Field())
			errs[field] = append(errs[field], validationMessage(fe))
		}
	} else {
		errs["request"] = []string{"Invalid request payload"}
	}
	c.JSON(http.StatusUnprocessableEntity, structs.APIResponse{
		Success: false,
		Message: "Validation failed",
		Errors:  errs,
	})
}

func validationMessage(fe validator.FieldError) string {
	switch fe.Tag() {
	case "required":
		return fe.Field() + " is required"
	case "email":
		return fe.Field() + " must be a valid email address"
	case "min":
		return fe.Field() + " must be at least " + fe.Param() + " characters"
	case "max":
		return fe.Field() + " must be at most " + fe.Param() + " characters"
	case "oneof":
		return fe.Field() + " must be one of: " + fe.Param()
	case "hexcolor":
		return fe.Field() + " must be a valid hex color (e.g. #FCCF00)"
	case "gt":
		return fe.Field() + " must be greater than " + fe.Param()
	default:
		return fe.Field() + " is invalid"
	}
}

// ParsePagination clamps page >= 1 and 1 <= per_page <= 100 to prevent division-by-zero and DoS.
func ParsePagination(c *gin.Context, defaultPerPage int) (page int, perPage int, offset int) {
	if defaultPerPage < 1 || defaultPerPage > 100 {
		defaultPerPage = 20
	}
	page, _ = strconv.Atoi(c.DefaultQuery("page", "1"))
	perPage, _ = strconv.Atoi(c.DefaultQuery("per_page", strconv.Itoa(defaultPerPage)))
	if page < 1 {
		page = 1
	}
	if perPage < 1 {
		perPage = defaultPerPage
	}
	if perPage > 100 {
		perPage = 100
	}
	offset = (page - 1) * perPage
	return page, perPage, offset
}

func BuildPaginated(page, perPage int, total int64, data interface{}) structs.PaginatedData {
	if perPage < 1 {
		perPage = 20
	}
	lastPage := int((total + int64(perPage) - 1) / int64(perPage))
	if lastPage < 1 {
		lastPage = 1
	}
	return structs.PaginatedData{
		CurrentPage: page,
		PerPage:     perPage,
		Total:       total,
		LastPage:    lastPage,
		Data:        data,
	}
}
