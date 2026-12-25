package structs

type UpdateSiteSettingRequest struct {
	Value string `json:"value"`
}

type BulkUpdateSiteSettingsRequest struct {
	Settings map[string]string `json:"settings" binding:"required"`
}
