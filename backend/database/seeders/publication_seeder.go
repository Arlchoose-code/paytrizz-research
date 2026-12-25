package seeders

import (
	"errors"
	"paytrizz-research-backend/models"
	"time"

	"gorm.io/gorm"
)

func SeedPublications(db *gorm.DB) error {
	var admin models.User
	if err := db.Where("role = ?", models.RoleAdmin).First(&admin).Error; err != nil {
		return nil
	}
	var catRes, catNews models.Category
	db.Where("scope = ? AND slug = ?", "research", "compression-quantization").First(&catRes)
	db.Where("scope = ? AND slug = ?", "newsroom", "releases").First(&catNews)

	now := time.Now()
	pubs := []struct {
		Item models.Publication
		Slug string
	}{
		{
			Slug: "quantizing-compact-bilingual-models",
			Item: models.Publication{
				Type:           models.PublicationTypeResearch,
				Slug:           "quantizing-compact-bilingual-models",
				Title:          "Practical Quantization Trade-offs for Compact Bilingual Models",
				Excerpt:        "Empirical findings from deploying quantized Indonesian-English reasoning models on everyday laptops without degrading structured JSON outputs.",
				Content:        "<h2>Abstract</h2><p>Running compact language models locally requires balancing memory footprint against instruction fidelity. We share our evaluation methodology from shipping <strong>Noe-1</strong>.</p><h2>Evaluation Setup</h2><p>We compared FP16, Q8_0, and Q4_K_M checkpoints on structured extraction, Indonesian comprehension, and multi-turn conversation coherence.</p><ul><li>Q4_K_M retained strong formatting accuracy when paired with targeted post-training data</li><li>Latency dropped substantially on CPU-only laptops</li></ul>",
				ReadingMinutes: 4,
				PaperURL:       "https://huggingface.co/Noexelabs/Noe-1",
				BibTeX:         "@article{paytrizz2026quant,\n  title={Practical Quantization Trade-offs for Compact Bilingual Models},\n  author={Kusuma, Nadia and Haryono, Syahrul},\n  year={2026},\n  journal={PayTrizz Research Technical Reports}\n}",
				IsFeatured:     true,
				Status:         "published",
				CreatedBy:      admin.ID,
				PublishedAt:    &now,
			},
		},
		{
			Slug: "introducing-paytrizz-research",
			Item: models.Publication{
				Type:           models.PublicationTypeNewsroom,
				Slug:           "introducing-paytrizz-research",
				Title:          "Introducing PayTrizz Research",
				Excerpt:        "Why we unified our open AI model releases, technical research reports, and applied fullstack engineering work under one roof.",
				Content:        "<h2>One Lab, Two Complementary Crafts</h2><p>Today we are launching <strong>PayTrizz Research</strong>, a home where open AI models like Noe-1 live alongside production software platforms such as Academy Prometheus.</p><p>By keeping research and engineering in the same team, every benchmark we run informs the systems we ship.</p>",
				ReadingMinutes: 2,
				IsFeatured:     true,
				Status:         "published",
				CreatedBy:      admin.ID,
				PublishedAt:    &now,
			},
		},
	}

	var founder, researcher models.TeamMember
	db.Where("slug = ?", "syahrul-haryono").First(&founder)
	db.Where("slug = ?", "nadia-kusuma").First(&researcher)

	for _, entry := range pubs {
		var existing models.Publication
		err := db.Where("slug = ?", entry.Slug).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		item := entry.Item
		if item.Type == models.PublicationTypeResearch && catRes.ID > 0 {
			item.CategoryID = &catRes.ID
		} else if item.Type == models.PublicationTypeNewsroom && catNews.ID > 0 {
			item.CategoryID = &catNews.ID
		}
		if err := db.Create(&item).Error; err != nil {
			return err
		}
		if founder.ID > 0 {
			db.Create(&models.PublicationContributor{PublicationID: item.ID, MemberID: founder.ID, RoleLabel: "Author", SortOrder: 1})
		}
		if item.Type == models.PublicationTypeResearch && researcher.ID > 0 {
			db.Create(&models.PublicationContributor{PublicationID: item.ID, MemberID: researcher.ID, RoleLabel: "Lead Author", SortOrder: 0})
		}
	}
	return nil
}
