package structs

type RevalidationJobDTO struct {
	ID     uint64  `json:"id"`
	Tag    string  `json:"tag"`
	Path   *string `json:"path,omitempty"`
	Status string  `json:"status"`
}
