package models

import (
	"database/sql/driver"
	"encoding/json"
	"errors"
	"strings"
)

// StringList stores a slice of strings as JSON in MySQL
type StringList []string

func (s StringList) Value() (driver.Value, error) {
	if s == nil {
		return "[]", nil
	}
	b, err := json.Marshal(s)
	return string(b), err
}

func (s *StringList) Scan(value interface{}) error {
	if value == nil {
		*s = StringList{}
		return nil
	}
	var bytes []byte
	switch v := value.(type) {
	case []byte:
		bytes = v
	case string:
		bytes = []byte(v)
	default:
		return errors.New("unsupported type for StringList")
	}
	if len(bytes) == 0 {
		*s = StringList{}
		return nil
	}
	return json.Unmarshal(bytes, s)
}

// MailAddressJSON represents a single email address entry
type MailAddressJSON struct {
	Name    string `json:"name,omitempty"`
	Address string `json:"address"`
}

// MailAddressList stores email address entries as JSON in MySQL
type MailAddressList []MailAddressJSON

func (m MailAddressList) Value() (driver.Value, error) {
	if m == nil {
		return "[]", nil
	}
	b, err := json.Marshal(m)
	return string(b), err
}

func (m *MailAddressList) Scan(value interface{}) error {
	if value == nil {
		*m = MailAddressList{}
		return nil
	}
	var bytes []byte
	switch v := value.(type) {
	case []byte:
		bytes = v
	case string:
		bytes = []byte(v)
	default:
		return errors.New("unsupported type for MailAddressList")
	}
	if len(bytes) == 0 {
		*m = MailAddressList{}
		return nil
	}
	return json.Unmarshal(bytes, m)
}

// stripHeaderCRLF removes CR, LF, and null bytes from single-line fields
func stripHeaderCRLF(v string) string {
	v = strings.ReplaceAll(v, "\r", "")
	v = strings.ReplaceAll(v, "\n", "")
	v = strings.ReplaceAll(v, "\x00", "")
	return strings.TrimSpace(v)
}

func normalizeEmail(v string) string {
	return strings.ToLower(stripHeaderCRLF(v))
}
