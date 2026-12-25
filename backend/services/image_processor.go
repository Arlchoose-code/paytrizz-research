package services

import (
	"bytes"
	"errors"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"

	"github.com/KarpelesLab/gowebp"
	"github.com/disintegration/imaging"
	_ "golang.org/x/image/webp"
)

const (
	MaxImageDimension = 8000
	MaxImagePixels    = 40_000_000
)

type ImageVariants struct {
	Original []byte
	Medium   []byte
	Thumb    []byte
}

type ImageProcessor struct{}

func NewImageProcessor() *ImageProcessor {
	return &ImageProcessor{}
}

// ProcessToWebP validates image dimensions before full decoding to prevent decompression bombs.
func (p *ImageProcessor) ProcessToWebP(data []byte) (*ImageVariants, error) {
	cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		return nil, errors.New("invalid or unsupported image file")
	}
	if cfg.Width <= 0 || cfg.Height <= 0 || cfg.Width > MaxImageDimension || cfg.Height > MaxImageDimension || int64(cfg.Width)*int64(cfg.Height) > MaxImagePixels {
		return nil, errors.New("image dimensions exceed allowed safety limits (max 8000x8000 / 40MP)")
	}

	img, err := imaging.Decode(bytes.NewReader(data), imaging.AutoOrientation(true))
	if err != nil {
		return nil, errors.New("failed to decode image")
	}

	encodeWebP := func(src image.Image, quality float32) ([]byte, error) {
		var buf bytes.Buffer
		if err := gowebp.Encode(&buf, src, &gowebp.Options{Lossy: true, Quality: quality}); err != nil {
			return nil, err
		}
		return buf.Bytes(), nil
	}

	origBytes, err := encodeWebP(img, 85)
	if err != nil {
		return nil, err
	}

	medImg := img
	if img.Bounds().Dx() > 1000 {
		medImg = imaging.Resize(img, 1000, 0, imaging.Lanczos)
	}
	medBytes, err := encodeWebP(medImg, 80)
	if err != nil {
		return nil, err
	}

	thumbImg := imaging.Fill(img, 400, 300, imaging.Center, imaging.Lanczos)
	thumbBytes, err := encodeWebP(thumbImg, 75)
	if err != nil {
		return nil, err
	}

	return &ImageVariants{
		Original: origBytes,
		Medium:   medBytes,
		Thumb:    thumbBytes,
	}, nil
}
