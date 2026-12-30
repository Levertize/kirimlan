package storage

import (
	"fmt"
	"os"
	"path"
	"path/filepath"
	"strings"
	"unicode"
)

const maxFilenameBytes = 180

var windowsReservedNames = map[string]struct{}{
	"CON": {}, "PRN": {}, "AUX": {}, "NUL": {},
	"COM1": {}, "COM2": {}, "COM3": {}, "COM4": {}, "COM5": {}, "COM6": {}, "COM7": {}, "COM8": {}, "COM9": {},
	"LPT1": {}, "LPT2": {}, "LPT3": {}, "LPT4": {}, "LPT5": {}, "LPT6": {}, "LPT7": {}, "LPT8": {}, "LPT9": {},
}

// SanitizeFilename neutralizes path traversal, OS-illegal characters, and Windows reserved device names.
func SanitizeFilename(raw string) string {
	normalized := strings.ReplaceAll(raw, "\\", "/")
	base := path.Base(strings.TrimSpace(normalized))
	if base == "" || base == "." || base == ".." || base == "/" {
		return "untitled"
	}

	var b strings.Builder
	b.Grow(len(base))
	for _, r := range base {
		if r < 0x20 || r == 0x7f || unicode.IsControl(r) {
			continue
		}
		switch r {
		case '<', '>', ':', '"', '/', '\\', '|', '?', '*':
			b.WriteByte('_')
		default:
			b.WriteRune(r)
		}
	}

	cleaned := strings.TrimRight(strings.TrimSpace(b.String()), " .")
	cleaned = strings.TrimLeft(cleaned, " ")
	if cleaned == "" || cleaned == "." || cleaned == ".." {
		return "untitled"
	}

	// Guard Windows reserved device names (e.g. CON, NUL.txt, com1.pdf).
	stem := cleaned
	if idx := strings.IndexByte(cleaned, '.'); idx >= 0 {
		stem = cleaned[:idx]
	}
	if _, reserved := windowsReservedNames[strings.ToUpper(stem)]; reserved {
		cleaned = "_" + cleaned
	}

	// Enforce safe filename byte length while preserving file extension.
	if len(cleaned) > maxFilenameBytes {
		ext := filepath.Ext(cleaned)
		if len(ext) > 24 {
			ext = ""
		}
		namePart := strings.TrimSuffix(cleaned, ext)
		limit := maxFilenameBytes - len(ext)
		if limit < 1 {
			limit = maxFilenameBytes
			ext = ""
		}
		namePart = truncateUTF8(namePart, limit)
		namePart = strings.TrimRight(namePart, " .")
		if namePart == "" {
			namePart = "file"
		}
		cleaned = namePart + ext
	}

	return cleaned
}

func truncateUTF8(s string, maxBytes int) string {
	if len(s) <= maxBytes {
		return s
	}
	var out strings.Builder
	for _, r := range s {
		if out.Len()+len(string(r)) > maxBytes {
			break
		}
		out.WriteRune(r)
	}
	return out.String()
}

// ResolveUniquePath returns a collision-free filename and absolute path inside dir.
// Caller must hold a lock when called concurrently.
func ResolveUniquePath(dir, sanitizedName string) (string, string) {
	ext := filepath.Ext(sanitizedName)
	base := strings.TrimSuffix(sanitizedName, ext)

	candidate := sanitizedName
	fullPath := filepath.Join(dir, candidate)
	if _, err := os.Stat(fullPath); os.IsNotExist(err) {
		return candidate, fullPath
	}

	for i := 1; i <= 9999; i++ {
		candidate = fmt.Sprintf("%s (%d)%s", base, i, ext)
		fullPath = filepath.Join(dir, candidate)
		if _, err := os.Stat(fullPath); os.IsNotExist(err) {
			return candidate, fullPath
		}
	}
	return fmt.Sprintf("%s_%d%s", base, os.Getpid(), ext), filepath.Join(dir, fmt.Sprintf("%s_%d%s", base, os.Getpid(), ext))
}
