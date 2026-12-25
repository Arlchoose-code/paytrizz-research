package structs

type CreateTeamMemberRequest struct {
	Name             string  `json:"name" binding:"required,min=2,max=120"`
	Email            string  `json:"email" binding:"required,email,max=190"`
	Role             string  `json:"role" binding:"omitempty,oneof=admin member"`
	RoleTitle        string  `json:"role_title" binding:"max=120"`
	FocusArea        string  `json:"focus_area" binding:"max=160"`
	Bio              string   `json:"bio" binding:"max=20000"`
	Skills           []string `json:"skills" binding:"max=40"`
	Location         string  `json:"location" binding:"max=120"`
	IsPublished      *bool   `json:"is_published"`
	IsFeatured       *bool   `json:"is_featured"`
	SortOrder        int     `json:"sort_order"`
	AutoMailboxLocal string  `json:"auto_mailbox_local" binding:"max=32"`
	Password         *string `json:"password" binding:"omitempty,min=10,max=128"`
}

type UpdateTeamMemberRequest struct {
	Name          *string                     `json:"name" binding:"omitempty,min=2,max=120"`
	Role          *string                     `json:"role" binding:"omitempty,oneof=admin member"`
	RoleTitle     *string                     `json:"role_title" binding:"omitempty,max=120"`
	FocusArea     *string                     `json:"focus_area" binding:"omitempty,max=160"`
	Bio           *string                     `json:"bio" binding:"omitempty,max=20000"`
	Skills        *[]string                   `json:"skills" binding:"omitempty,max=40"`
	Location      *string                     `json:"location" binding:"omitempty,max=120"`
	AvatarMediaID *uint64                     `json:"avatar_media_id"`
	CVMediaID     *uint64                     `json:"cv_media_id"`
	IsCVPublic    *bool                       `json:"is_cv_public"`
	IsActive      *bool                       `json:"is_active"`
	IsPublished   *bool                       `json:"is_published"`
	IsFeatured    *bool                       `json:"is_featured"`
	SortOrder     *int                        `json:"sort_order"`
	Experiences   *[]MemberExperienceInput    `json:"experiences"`
	Educations    *[]MemberEducationInput     `json:"educations"`
	Certificates  *[]MemberCertificateInput   `json:"certificates"`
	Links         *[]MemberLinkInput          `json:"links"`
}

type UpdatePortalProfileRequest struct {
	Name          *string                   `json:"name" binding:"omitempty,min=2,max=120"`
	RoleTitle     *string                   `json:"role_title" binding:"omitempty,max=120"`
	FocusArea     *string                   `json:"focus_area" binding:"omitempty,max=160"`
	Bio           *string                   `json:"bio" binding:"omitempty,max=20000"`
	Skills        *[]string                 `json:"skills" binding:"omitempty,max=40"`
	Location      *string                   `json:"location" binding:"omitempty,max=120"`
	AvatarMediaID *uint64                   `json:"avatar_media_id"`
	CVMediaID     *uint64                   `json:"cv_media_id"`
	IsCVPublic    *bool                     `json:"is_cv_public"`
	Experiences   *[]MemberExperienceInput  `json:"experiences"`
	Educations    *[]MemberEducationInput   `json:"educations"`
	Certificates  *[]MemberCertificateInput `json:"certificates"`
	Links         *[]MemberLinkInput        `json:"links"`
}

type AdminResetPasswordRequest struct {
	NewPassword *string `json:"new_password" binding:"omitempty,min=10,max=128"`
}
