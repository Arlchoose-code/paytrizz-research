package services

import (
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

const (
	MaxImageUploadBytes = 10 << 20 // 10 MB
	MaxDocUploadBytes   = 15 << 20 // 15 MB
)

var (
	allowedUploadModules = map[string]bool{
		"model":       true,
		"work":        true,
		"publication": true,
		"team":        true,
		"page":        true,
		"setting":     true,
		"certificate": true,
	}
	allowedImageMimes = map[string]bool{
		"image/jpeg": true,
		"image/png":  true,
		"image/webp": true,
		"image/gif":  true,
	}
	allowedImageExts = map[string]bool{
		".jpg":  true,
		".jpeg": true,
		".png":  true,
		".webp": true,
		".gif":  true,
	}
)

type UploadService struct {
	db             *gorm.DB
	imageProcessor *ImageProcessor
}

func NewUploadService(db *gorm.DB, imageProcessor *ImageProcessor) *UploadService {
	return &UploadService{db: db, imageProcessor: imageProcessor}
}

func (s *UploadService) publicRoot() string {
	if config.AppConfig != nil && config.AppConfig.PublicStoragePath != "" {
		return config.AppConfig.PublicStoragePath
	}
	return "./storage/media"
}

func (s *UploadService) privateRoot() string {
	if config.AppConfig != nil && config.AppConfig.PrivateStoragePath != "" {
		return config.AppConfig.PrivateStoragePath
	}
	return "./storage/private"
}

func (s *UploadService) uniqueName(dir, ext string) (string, error) {
	for i := 0; i < 5; i++ {
		tok, err := helpers.GenerateURLSafeToken(24)
		if err != nil {
			return "", err
		}
		name := tok + ext
		if _, err := os.Stat(filepath.Join(dir, name)); os.IsNotExist(err) {
			return name, nil
		}
	}
	return "", errors.New("could not generate unique filename")
}

// SaveUploadedFile enforces strict MIME + extension whitelist, size limits, WebP conversion, CSPRNG filenames, and isolated private storage.
func (s *UploadService) SaveUploadedFile(fh *multipart.FileHeader, module, visibility, altText string, uploaderID *uint64) (*models.Media, error) {
	cleanModule := strings.ToLower(strings.TrimSpace(module))
	if !allowedUploadModules[cleanModule] {
		return nil, errors.New("invalid upload module")
	}

	if visibility != models.MediaVisibilityPrivate {
		visibility = models.MediaVisibilityPublic
	}

	ext := strings.ToLower(filepath.Ext(fh.Filename))
	file, err := fh.Open()
	if err != nil {
		return nil, errors.New("failed to read uploaded file")
	}
	defer file.Close()

	maxCap := int64(MaxDocUploadBytes)
	if allowedImageExts[ext] {
		maxCap = MaxImageUploadBytes
	}
	data, err := io.ReadAll(io.LimitReader(file, maxCap+1))
	if err != nil {
		return nil, errors.New("failed to read upload stream")
	}
	if int64(len(data)) > maxCap {
		return nil, fmt.Errorf("file exceeds maximum allowed size (%d MB)", maxCap>>20)
	}
	if len(data) == 0 {
		return nil, errors.New("uploaded file is empty")
	}

	detectedMime := strings.Split(http.DetectContentType(data), ";")[0]
	origName := helpers.StripCRLF(filepath.Base(fh.Filename))
	if origName == "" || origName == "." {
		origName = "upload"
	}

	root := s.publicRoot()
	urlPrefix := "/storage/media/" + cleanModule
	dirPerm := os.FileMode(0755)
	filePerm := os.FileMode(0644)
	if visibility == models.MediaVisibilityPrivate {
		root = s.privateRoot()
		urlPrefix = "private://" + cleanModule
		dirPerm = 0700
		filePerm = 0600
	}

	var media models.Media
	if allowedImageMimes[detectedMime] && allowedImageExts[ext] {
		variants, err := s.imageProcessor.ProcessToWebP(data)
		if err != nil {
			return nil, err
		}

		origDir := filepath.Join(root, cleanModule, "originals")
		medDir := filepath.Join(root, cleanModule, "medium")
		thumbDir := filepath.Join(root, cleanModule, "thumbnails")
		for _, d := range []string{origDir, medDir, thumbDir} {
			if err := os.MkdirAll(d, dirPerm); err != nil {
				return nil, err
			}
		}

		fileName, err := s.uniqueName(origDir, ".webp")
		if err != nil {
			return nil, err
		}

		writes := []struct {
			path string
			buf  []byte
		}{
			{filepath.Join(origDir, fileName), variants.Original},
			{filepath.Join(medDir, fileName), variants.Medium},
			{filepath.Join(thumbDir, fileName), variants.Thumb},
		}
		for _, w := range writes {
			if err := os.WriteFile(w.path, w.buf, filePerm); err != nil {
				for _, cleanup := range writes {
					_ = os.Remove(cleanup.path)
				}
				return nil, err
			}
		}

		media = models.Media{
			Module:       cleanModule,
			Visibility:   visibility,
			Kind:         "image",
			PathOriginal: urlPrefix + "/originals/" + fileName,
			PathMedium:   urlPrefix + "/medium/" + fileName,
			PathThumb:    urlPrefix + "/thumbnails/" + fileName,
			Mime:         "image/webp",
			SizeBytes:    int64(len(variants.Original)),
			OriginalName: origName,
			AltText:      helpers.StripCRLF(altText),
			UploadedByID: uploaderID,
		}
	} else if detectedMime == "application/pdf" && ext == ".pdf" {
		attDir := filepath.Join(root, cleanModule, "attachments")
		if err := os.MkdirAll(attDir, dirPerm); err != nil {
			return nil, err
		}
		fileName, err := s.uniqueName(attDir, ".pdf")
		if err != nil {
			return nil, err
		}
		dest := filepath.Join(attDir, fileName)
		if err := os.WriteFile(dest, data, filePerm); err != nil {
			return nil, err
		}
		media = models.Media{
			Module:       cleanModule,
			Visibility:   visibility,
			Kind:         "document",
			PathOriginal: urlPrefix + "/attachments/" + fileName,
			Mime:         "application/pdf",
			SizeBytes:    int64(len(data)),
			OriginalName: origName,
			AltText:      helpers.StripCRLF(altText),
			UploadedByID: uploaderID,
		}
	} else {
		return nil, errors.New("unsupported file type; allowed: JPG, PNG, WebP, GIF, or PDF")
	}

	if err := s.db.Create(&media).Error; err != nil {
		s.removeStoredPaths(media)
		return nil, err
	}
	return &media, nil
}

// ResolvePhysicalPath resolves a stored media path strictly contained inside its allowed root directory.
func (s *UploadService) ResolvePhysicalPath(storedPath, visibility string) (string, error) {
	var base, rel string
	if visibility == models.MediaVisibilityPrivate || strings.HasPrefix(storedPath, "private://") {
		base = s.privateRoot()
		rel = strings.TrimPrefix(storedPath, "private://")
	} else if strings.HasPrefix(storedPath, "/storage/media/") {
		base = s.publicRoot()
		rel = strings.TrimPrefix(storedPath, "/storage/media/")
	} else {
		return "", errors.New("invalid stored media path")
	}

	absBase, err := filepath.Abs(base)
	if err != nil {
		return "", err
	}
	absTarget, err := filepath.Abs(filepath.Join(absBase, filepath.FromSlash(rel)))
	if err != nil {
		return "", err
	}
	relCheck, err := filepath.Rel(absBase, absTarget)
	if err != nil || strings.HasPrefix(relCheck, "..") || filepath.IsAbs(relCheck) {
		return "", errors.New("path escapes storage root")
	}
	return absTarget, nil
}

func (s *UploadService) removeStoredPaths(m models.Media) {
	for _, p := range []string{m.PathOriginal, m.PathMedium, m.PathThumb} {
		if p == "" {
			continue
		}
		if phys, err := s.ResolvePhysicalPath(p, m.Visibility); err == nil {
			_ = os.Remove(phys)
		}
	}
}

func (s *UploadService) DeleteMedia(id uint64) error {
	var m models.Media
	if err := s.db.First(&m, id).Error; err != nil {
		return err
	}
	if err := s.db.Delete(&m).Error; err != nil {
		return err
	}
	s.removeStoredPaths(m)
	return nil
}

// moveFileCrossDevice moves src to dst using os.Rename with a copy+remove fallback.
func moveFileCrossDevice(src, dst string, perm os.FileMode) error {
	if err := os.Rename(src, dst); err == nil {
		return os.Chmod(dst, perm)
	}
	in, err := os.ReadFile(src)
	if err != nil {
		return err
	}
	if err := os.WriteFile(dst, in, perm); err != nil {
		return err
	}
	_ = os.Remove(src)
	return nil
}

// SetMediaVisibility moves a media record's files between public and private storage and updates DB paths.
func (s *UploadService) SetMediaVisibility(mediaID uint64, targetVisibility string) (*models.Media, error) {
	if targetVisibility != models.MediaVisibilityPrivate {
		targetVisibility = models.MediaVisibilityPublic
	}
	var m models.Media
	if err := s.db.First(&m, mediaID).Error; err != nil {
		return nil, err
	}
	if m.Visibility == targetVisibility {
		return &m, nil
	}

	oldPrefix := "/storage/media/" + m.Module
	newPrefix := "private://" + m.Module
	dirPerm := os.FileMode(0700)
	filePerm := os.FileMode(0600)
	if targetVisibility == models.MediaVisibilityPublic {
		oldPrefix = "private://" + m.Module
		newPrefix = "/storage/media/" + m.Module
		dirPerm = 0755
		filePerm = 0644
	}

	remap := func(stored string) (string, error) {
		if stored == "" {
			return "", nil
		}
		if !strings.HasPrefix(stored, oldPrefix+"/") {
			return stored, nil
		}
		subRel := strings.TrimPrefix(stored, oldPrefix+"/")
		oldPhys, err := s.ResolvePhysicalPath(stored, m.Visibility)
		if err != nil {
			return "", err
		}
		newStored := newPrefix + "/" + subRel
		newPhys, err := s.ResolvePhysicalPath(newStored, targetVisibility)
		if err != nil {
			return "", err
		}
		if err := os.MkdirAll(filepath.Dir(newPhys), dirPerm); err != nil {
			return "", err
		}
		if _, statErr := os.Stat(oldPhys); statErr == nil {
			if err := moveFileCrossDevice(oldPhys, newPhys, filePerm); err != nil {
				return "", err
			}
		}
		return newStored, nil
	}

	newOrig, err := remap(m.PathOriginal)
	if err != nil {
		return nil, err
	}
	newMed, err := remap(m.PathMedium)
	if err != nil {
		return nil, err
	}
	newThumb, err := remap(m.PathThumb)
	if err != nil {
		return nil, err
	}

	m.Visibility = targetVisibility
	m.PathOriginal = newOrig
	m.PathMedium = newMed
	m.PathThumb = newThumb
	if err := s.db.Model(&m).Updates(map[string]interface{}{
		"visibility":    m.Visibility,
		"path_original": m.PathOriginal,
		"path_medium":   m.PathMedium,
		"path_thumb":    m.PathThumb,
	}).Error; err != nil {
		return nil, err
	}
	return &m, nil
}
