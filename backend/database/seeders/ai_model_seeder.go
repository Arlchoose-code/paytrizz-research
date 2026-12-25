package seeders

import (
	"encoding/json"
	"errors"
	"paytrizz-research-backend/models"
	"time"

	"gorm.io/datatypes"
	"gorm.io/gorm"
)

func SeedAIModels(db *gorm.DB) error {
	var existing models.AIModel
	if err := db.Where("slug = ?", "noe-1").First(&existing).Error; err == nil {
		return nil
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}

	var admin models.User
	if err := db.Where("role = ?", models.RoleAdmin).First(&admin).Error; err != nil {
		return nil
	}
	var cat models.Category
	db.Where("scope = ? AND slug = ?", "model", "reasoning-llm").First(&cat)

	specs, _ := json.Marshal([]map[string]string{
		{"label": "Architecture", "value": "Transformer Decoder (Fine-tuned LoRA)"},
		{"label": "Format", "value": "GGUF Q4_K_M / Safetensors"},
		{"label": "Target Runtime", "value": "llama.cpp, Ollama, MLX"},
		{"label": "Languages", "value": "Indonesian & English"},
	})
	benchmarks, _ := json.Marshal([]map[string]interface{}{
		{"metric": "Instruction Following", "score": 81.4, "baseline": 74.2},
		{"metric": "Indonesian QA", "score": 84.0, "baseline": 71.8},
		{"metric": "Tool / JSON Accuracy", "score": 88.5, "baseline": 79.1},
		{"metric": "Multi-turn Coherence", "score": 79.6, "baseline": 73.0},
	})

	now := time.Now()
	relDate := time.Date(2026, 11, 15, 0, 0, 0, 0, time.UTC)
	var catID *uint64
	if cat.ID > 0 {
		catID = &cat.ID
	}

	m := models.AIModel{
		Slug:           "noe-1",
		Name:           "Noe-1",
		Version:        "v1.0",
		Summary:        "Compact bilingual conversational reasoning model engineered for responsive local deployment across Indonesian and English workloads.",
		Content:        "<h2>Overview</h2><p><strong>Noe-1</strong> is PayTrizz Research's flagship compact conversational model designed to run smoothly on consumer hardware while keeping strong bilingual fluency in Indonesian and English.</p><h2>Training &amp; Compression</h2><p>We curated high-signal multi-turn instruction mixtures and applied parameter-efficient fine-tuning prior to quantization so small-footprint builds preserve structured reasoning and JSON reliability.</p><ul><li>Optimized for low-latency local inference via GGUF</li><li>Evaluated against open baseline checkpoints on consistent prompts</li><li>Released with transparent limitations and reproduction notes</li></ul><blockquote><p>Strong local models should feel crisp, honest, and easy to deploy, not trapped behind fragile cloud pipelines.</p></blockquote>",
		CategoryID:     catID,
		ParamsLabel:    "Compact LLM",
		SizeLabel:      "GGUF Q4_K_M",
		ContextLabel:   "32K tokens",
		License:        "Apache-2.0",
		ReleaseDate:    &relDate,
		SpecsJSON:      datatypes.JSON(specs),
		BenchmarksJSON: datatypes.JSON(benchmarks),
		InstallSnippet: "huggingface-cli download Noexelabs/Noe-1 --local-dir ./models/noe-1\n# Run with llama.cpp\n./llama-cli -m ./models/noe-1/noe-1-q4_k_m.gguf -p \"Halo Noe-1, jelaskan apa itu kuantisasi.\"",
		HFURL:          "https://huggingface.co/Noexelabs/Noe-1",
		GitHubURL:      "https://github.com/Arlchoose-code",
		BibTeX:         "@misc{paytrizz2026noe1,\n  title={Noe-1: Compact Bilingual Conversational Model},\n  author={Haryono, Syahrul and Kusuma, Nadia},\n  year={2026},\n  publisher={PayTrizz Research},\n  url={https://huggingface.co/Noexelabs/Noe-1}\n}",
		IsFeatured:     true,
		Status:         "published",
		CreatedBy:      admin.ID,
		PublishedAt:    &now,
	}
	if err := db.Create(&m).Error; err != nil {
		return err
	}

	var founder, researcher models.TeamMember
	if err := db.Where("slug = ?", "syahrul-haryono").First(&founder).Error; err == nil {
		db.Create(&models.AIModelContributor{ModelID: m.ID, MemberID: founder.ID, RoleLabel: "Lead Researcher", SortOrder: 1})
	}
	if err := db.Where("slug = ?", "nadia-kusuma").First(&researcher).Error; err == nil {
		db.Create(&models.AIModelContributor{ModelID: m.ID, MemberID: researcher.ID, RoleLabel: "Evaluation & Quantization", SortOrder: 2})
	}

	var tags []models.Tag
	db.Where("slug IN ?", []string{"llm", "quantization", "gguf"}).Find(&tags)
	for _, t := range tags {
		db.Create(&models.AIModelTag{ModelID: m.ID, TagID: t.ID})
	}
	return nil
}
