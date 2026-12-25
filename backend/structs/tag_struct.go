package structs

type CreateTagRequest struct {
	Name string `json:"name" binding:"required,min=1,max=80"`
}

type UpdateTagRequest struct {
	Name string `json:"name" binding:"required,min=1,max=80"`
}
