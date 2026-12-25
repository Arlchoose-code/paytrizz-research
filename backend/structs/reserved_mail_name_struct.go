package structs

type CreateReservedMailNameRequest struct {
	LocalPart string `json:"local_part" binding:"required,min=2,max=32"`
	Reason    string `json:"reason" binding:"max=200"`
}
