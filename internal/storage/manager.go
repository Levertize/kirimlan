package storage

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"mime"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

var (
	ErrFileNotFound     = errors.New("file not found")
	ErrFileTooLarge     = errors.New("file exceeds maximum allowed size")
	ErrTransferCanceled = errors.New("transfer canceled")
)

// FileItem represents metadata for an active file in the transfer queue.
type FileItem struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Size        int64     `json:"size"`
	MimeType    string    `json:"mimeType"`
	Source      string    `json:"source"` // "host" or "client"
	UploadedBy  string    `json:"uploadedBy"`
	SavedTo     string    `json:"savedTo"`
	IsImage     bool      `json:"isImage"`
	PreviewKind string    `json:"previewKind"`
	CreatedAt   time.Time `json:"createdAt"`

	diskPath string
	readOnly bool // true for files shared via `kirimlan send`, never deleted by KirimLAN
}

const maxRemovedFiles = 30

// TransferProgress describes a live streaming upload/download snapshot.
type TransferProgress struct {
	ID               string  `json:"id"`
	Name             string  `json:"name"`
	Size             int64   `json:"size"` // -1 if unknown
	BytesTransferred int64   `json:"bytesTransferred"`
	Percent          int     `json:"percent"`
	SpeedBps         float64 `json:"speedBps"`
	EtaSeconds       int     `json:"etaSeconds"`
	Direction        string  `json:"direction"` // "rx" (incoming to host) or "tx"
	FromLabel        string  `json:"fromLabel"`
	State            string  `json:"state"` // "active", "done", "canceled", "error"
}

type activeTransfer struct {
	progress TransferProgress
	partPath string
	cancel   context.CancelFunc
}

// Manager coordinates streaming disk writes, session file catalog, and auto-destruct cleanup.
type Manager struct {
	mu            sync.RWMutex
	targetDir     string
	displayDir    string
	ephemeral     bool
	ephemeralDir  string
	maxFileBytes  int64 // 0 means unlimited
	files         map[string]*FileItem
	order         []string
	removed       map[string]*FileItem
	removedOrder  []string // newest removed first
	active        map[string]*activeTransfer
	receivedPaths map[string]struct{} // received non-readonly files tracked for ephemeral cleanup
}

func NewManager(targetDir string, ephemeral bool, maxFileBytes int64) (*Manager, error) {
	if strings.TrimSpace(targetDir) == "" {
		targetDir = "./kirimlan-received"
	}

	absDir, err := filepath.Abs(targetDir)
	if err != nil {
		return nil, fmt.Errorf("resolve target dir: %w", err)
	}

	var ephemDir string
	if ephemeral {
		ephemDir, err = os.MkdirTemp("", "kirimlan-ephemeral-*")
		if err != nil {
			return nil, fmt.Errorf("create ephemeral temp dir: %w", err)
		}
		absDir = ephemDir
	} else {
		if err := os.MkdirAll(absDir, 0o755); err != nil {
			return nil, fmt.Errorf("create target dir %s: %w", absDir, err)
		}
	}

	return &Manager{
		targetDir:     absDir,
		displayDir:    targetDir,
		ephemeral:     ephemeral,
		ephemeralDir:  ephemDir,
		maxFileBytes:  maxFileBytes,
		files:         make(map[string]*FileItem),
		removed:       make(map[string]*FileItem),
		active:        make(map[string]*activeTransfer),
		receivedPaths: make(map[string]struct{}),
	}, nil
}

func (m *Manager) TargetDir() string {
	m.mu.RLock()
	defer m.mu.RUnlock()
	return m.targetDir
}

func (m *Manager) DisplayDir() string {
	m.mu.RLock()
	defer m.mu.RUnlock()
	if m.ephemeral {
		return "ephemeral session storage"
	}
	return m.displayDir
}

func (m *Manager) IsEphemeral() bool {
	m.mu.RLock()
	defer m.mu.RUnlock()
	return m.ephemeral
}

func (m *Manager) SetEphemeral(enabled bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.ephemeral = enabled
}

// AddSharedFile registers an existing local file (e.g. from `kirimlan send`) as read-only.
func (m *Manager) AddSharedFile(localPath, sharedBy string) (*FileItem, error) {
	absPath, err := filepath.Abs(localPath)
	if err != nil {
		return nil, err
	}
	info, err := os.Stat(absPath)
	if err != nil {
		return nil, err
	}
	if info.IsDir() {
		return nil, fmt.Errorf("%s is a directory; share individual files in MVP", localPath)
	}

	id := newID()
	name := filepath.Base(absPath)
	mimeType := detectMimeType(name)
	item := &FileItem{
		ID:          id,
		Name:        name,
		Size:        info.Size(),
		MimeType:    mimeType,
		Source:      "host",
		UploadedBy:  sharedBy,
		SavedTo:     "Ready to download",
		IsImage:     strings.HasPrefix(mimeType, "image/"),
		PreviewKind: ClassifyPreviewKind(name, mimeType),
		CreatedAt:   time.Now().UTC(),
		diskPath:    absPath,
		readOnly:    true,
	}

	m.mu.Lock()
	m.files[id] = item
	m.order = append([]string{id}, m.order...)
	m.mu.Unlock()
	return cloneFileItem(item), nil
}

// SaveStream streams r directly to a .part file on disk, reporting progress, then atomically renames on EOF.
func (m *Manager) SaveStream(
	parentCtx context.Context,
	rawFilename string,
	providedMime string,
	source string,
	uploadedBy string,
	expectedSize int64,
	r io.Reader,
	onProgress func(TransferProgress),
) (*FileItem, error) {
	ctx, cancel := context.WithCancel(parentCtx)
	defer cancel()

	id := newID()
	sanitized := SanitizeFilename(rawFilename)
	mimeType := strings.TrimSpace(providedMime)
	if mimeType == "" || mimeType == "application/octet-stream" {
		mimeType = detectMimeType(sanitized)
	}

	m.mu.RLock()
	dir := m.targetDir
	maxBytes := m.maxFileBytes
	displayDir := m.displayDir
	ephemeral := m.ephemeral
	m.mu.RUnlock()

	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, fmt.Errorf("ensure upload dir: %w", err)
	}

	partPath := filepath.Join(dir, fmt.Sprintf(".kirimlan-%s.part", id))
	partFile, err := os.OpenFile(partPath, os.O_CREATE|os.O_WRONLY|os.O_EXCL, 0o644)
	if err != nil {
		return nil, fmt.Errorf("create part file: %w", err)
	}

	direction := "rx"
	if source == "host" {
		direction = "tx"
	}

	initialProgress := TransferProgress{
		ID:        id,
		Name:      sanitized,
		Size:      expectedSize,
		Direction: direction,
		FromLabel: uploadedBy,
		State:     "active",
	}

	m.mu.Lock()
	m.active[id] = &activeTransfer{
		progress: initialProgress,
		partPath: partPath,
		cancel:   cancel,
	}
	m.mu.Unlock()

	cleanupPart := func() {
		_ = partFile.Close()
		_ = os.Remove(partPath)
		m.mu.Lock()
		delete(m.active, id)
		m.mu.Unlock()
	}

	if onProgress != nil {
		onProgress(initialProgress)
	}

	buf := make([]byte, 64*1024)
	var written int64
	started := time.Now()
	lastReport := started

	for {
		if err := ctx.Err(); err != nil {
			cleanupPart()
			if onProgress != nil {
				initialProgress.BytesTransferred = written
				initialProgress.State = "canceled"
				onProgress(initialProgress)
			}
			return nil, ErrTransferCanceled
		}

		nr, rerr := r.Read(buf)
		if nr > 0 {
			written += int64(nr)
			if maxBytes > 0 && written > maxBytes {
				cleanupPart()
				if onProgress != nil {
					initialProgress.BytesTransferred = written
					initialProgress.State = "error"
					onProgress(initialProgress)
				}
				return nil, ErrFileTooLarge
			}

			nw, werr := partFile.Write(buf[:nr])
			if werr != nil || nw != nr {
				cleanupPart()
				if onProgress != nil {
					initialProgress.BytesTransferred = written
					initialProgress.State = "error"
					onProgress(initialProgress)
				}
				if werr != nil {
					return nil, fmt.Errorf("write stream chunk: %w", werr)
				}
				return nil, io.ErrShortWrite
			}

			now := time.Now()
			if now.Sub(lastReport) >= 150*time.Millisecond {
				lastReport = now
				snap := computeProgress(id, sanitized, expectedSize, written, started, now, direction, uploadedBy)
				m.mu.Lock()
				if act, ok := m.active[id]; ok {
					act.progress = snap
				}
				m.mu.Unlock()
				if onProgress != nil {
					onProgress(snap)
				}
			}
		}

		if rerr == io.EOF {
			break
		}
		if rerr != nil {
			cleanupPart()
			if onProgress != nil {
				initialProgress.BytesTransferred = written
				initialProgress.State = "canceled"
				onProgress(initialProgress)
			}
			if ctx.Err() != nil {
				return nil, ErrTransferCanceled
			}
			return nil, fmt.Errorf("read upload stream: %w", rerr)
		}
	}

	if err := partFile.Sync(); err != nil {
		cleanupPart()
		return nil, fmt.Errorf("sync uploaded file: %w", err)
	}
	if err := partFile.Close(); err != nil {
		cleanupPart()
		return nil, fmt.Errorf("close uploaded file: %w", err)
	}

	m.mu.Lock()
	finalName, finalPath := ResolveUniquePath(dir, sanitized)
	if err := os.Rename(partPath, finalPath); err != nil {
		delete(m.active, id)
		m.mu.Unlock()
		_ = os.Remove(partPath)
		return nil, fmt.Errorf("finalize uploaded file: %w", err)
	}

	savedLabel := fmt.Sprintf("Saved to %s", displayDir)
	if ephemeral {
		savedLabel = "Ephemeral (deletes on exit)"
	}

	item := &FileItem{
		ID:          id,
		Name:        finalName,
		Size:        written,
		MimeType:    mimeType,
		Source:      source,
		UploadedBy:  uploadedBy,
		SavedTo:     savedLabel,
		IsImage:     strings.HasPrefix(mimeType, "image/"),
		PreviewKind: ClassifyPreviewKind(finalName, mimeType),
		CreatedAt:   time.Now().UTC(),
		diskPath:    finalPath,
		readOnly:    false,
	}

	delete(m.active, id)
	m.files[id] = item
	m.order = append([]string{id}, m.order...)
	m.receivedPaths[finalPath] = struct{}{}
	m.mu.Unlock()

	if onProgress != nil {
		doneSnap := computeProgress(id, finalName, written, written, started, time.Now(), direction, uploadedBy)
		doneSnap.Percent = 100
		doneSnap.EtaSeconds = 0
		doneSnap.State = "done"
		onProgress(doneSnap)
	}

	return cloneFileItem(item), nil
}

// CancelTransfer cancels an active streaming upload by ID.
func (m *Manager) CancelTransfer(id string) bool {
	m.mu.RLock()
	act, ok := m.active[id]
	m.mu.RUnlock()
	if !ok {
		return false
	}
	act.cancel()
	return true
}

// ActiveTransfers returns snapshots of all currently active streaming transfers.
func (m *Manager) ActiveTransfers() []TransferProgress {
	m.mu.RLock()
	defer m.mu.RUnlock()
	res := make([]TransferProgress, 0, len(m.active))
	for _, act := range m.active {
		res = append(res, act.progress)
	}
	return res
}

// List returns all files currently registered in the transfer queue (newest first).
func (m *Manager) List() []*FileItem {
	m.mu.RLock()
	defer m.mu.RUnlock()
	out := make([]*FileItem, 0, len(m.order))
	for _, id := range m.order {
		if item, ok := m.files[id]; ok {
			out = append(out, cloneFileItem(item))
		}
	}
	return out
}

// Get returns a file item and its underlying disk path for streaming downloads.
func (m *Manager) Get(id string) (*FileItem, string, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	item, ok := m.files[id]
	if !ok {
		return nil, "", ErrFileNotFound
	}
	return cloneFileItem(item), item.diskPath, nil
}

// Remove soft-deletes an item from the session transfer queue into an undo buffer.
// Ephemeral files are kept on disk until evicted over cap or cleaned up on shutdown (read-only shared files are never deleted).
func (m *Manager) Remove(id string) (*FileItem, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	item, ok := m.files[id]
	if !ok {
		return nil, ErrFileNotFound
	}
	delete(m.files, id)
	m.order = removeIDFromSlice(m.order, id)

	m.removed[id] = item
	m.removedOrder = append([]string{id}, removeIDFromSlice(m.removedOrder, id)...)

	for len(m.removedOrder) > maxRemovedFiles {
		evictID := m.removedOrder[len(m.removedOrder)-1]
		m.removedOrder = m.removedOrder[:len(m.removedOrder)-1]
		if evicted, exists := m.removed[evictID]; exists {
			delete(m.removed, evictID)
			if m.ephemeral && !evicted.readOnly && evicted.diskPath != "" {
				_ = os.Remove(evicted.diskPath)
				delete(m.receivedPaths, evicted.diskPath)
			}
		}
	}

	return cloneFileItem(item), nil
}

// Restore moves a soft-deleted item back to the top of the active transfer queue.
func (m *Manager) Restore(id string) (*FileItem, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	item, ok := m.removed[id]
	if !ok {
		return nil, ErrFileNotFound
	}
	if item.diskPath == "" {
		delete(m.removed, id)
		m.removedOrder = removeIDFromSlice(m.removedOrder, id)
		return nil, ErrFileNotFound
	}
	if _, err := os.Stat(item.diskPath); err != nil {
		delete(m.removed, id)
		m.removedOrder = removeIDFromSlice(m.removedOrder, id)
		return nil, ErrFileNotFound
	}

	delete(m.removed, id)
	m.removedOrder = removeIDFromSlice(m.removedOrder, id)
	m.files[id] = item
	m.order = append([]string{id}, m.order...)
	return cloneFileItem(item), nil
}

// RemovedList returns soft-deleted items (newest removed first) so clients stay synced across refreshes.
func (m *Manager) RemovedList() []*FileItem {
	m.mu.RLock()
	defer m.mu.RUnlock()
	out := make([]*FileItem, 0, len(m.removedOrder))
	for _, id := range m.removedOrder {
		if item, ok := m.removed[id]; ok {
			out = append(out, cloneFileItem(item))
		}
	}
	return out
}

// Cleanup aborts active transfers, removes .part files, and deletes active & soft-deleted received files if Ephemeral Mode is active.
func (m *Manager) Cleanup() int {
	m.mu.Lock()
	cancels := make([]context.CancelFunc, 0, len(m.active))
	parts := make([]string, 0, len(m.active))
	for _, act := range m.active {
		cancels = append(cancels, act.cancel)
		parts = append(parts, act.partPath)
	}
	ephemeral := m.ephemeral
	ephemDir := m.ephemeralDir

	toDelete := make(map[string]struct{}, len(m.receivedPaths)+len(m.removed))
	for p := range m.receivedPaths {
		if p != "" {
			toDelete[p] = struct{}{}
		}
	}
	for _, item := range m.files {
		if !item.readOnly && item.diskPath != "" {
			toDelete[item.diskPath] = struct{}{}
		}
	}
	for _, item := range m.removed {
		if !item.readOnly && item.diskPath != "" {
			toDelete[item.diskPath] = struct{}{}
		}
	}
	// Safety check: never delete any read-only shared file path.
	for _, item := range m.files {
		if item.readOnly && item.diskPath != "" {
			delete(toDelete, item.diskPath)
		}
	}
	for _, item := range m.removed {
		if item.readOnly && item.diskPath != "" {
			delete(toDelete, item.diskPath)
		}
	}

	received := make([]string, 0, len(toDelete))
	for p := range toDelete {
		received = append(received, p)
	}
	clear(m.removed)
	m.removedOrder = nil
	if ephemeral {
		clear(m.receivedPaths)
	}
	m.mu.Unlock()

	for _, cancel := range cancels {
		cancel()
	}
	for _, p := range parts {
		_ = os.Remove(p)
	}

	removedCount := 0
	if ephemeral {
		for _, p := range received {
			if err := os.Remove(p); err == nil {
				removedCount++
			}
		}
		if ephemDir != "" {
			_ = os.RemoveAll(ephemDir)
		}
	}

	// Sweep any lingering .kirimlan-*.part files in targetDir just in case.
	if matches, err := filepath.Glob(filepath.Join(m.targetDir, ".kirimlan-*.part")); err == nil {
		for _, match := range matches {
			_ = os.Remove(match)
		}
	}

	return removedCount
}

func computeProgress(id, name string, expectedSize, written int64, started, now time.Time, direction, fromLabel string) TransferProgress {
	elapsed := now.Sub(started).Seconds()
	if elapsed < 0.05 {
		elapsed = 0.05
	}
	speedBps := float64(written) / elapsed
	pct := 0
	eta := 0
	if expectedSize > 0 {
		pct = int((written * 100) / expectedSize)
		if pct > 99 {
			pct = 99
		}
		remaining := expectedSize - written
		if remaining > 0 && speedBps > 0 {
			eta = int(float64(remaining) / speedBps)
			if eta < 1 {
				eta = 1
			}
		}
	}
	return TransferProgress{
		ID:               id,
		Name:             name,
		Size:             expectedSize,
		BytesTransferred: written,
		Percent:          pct,
		SpeedBps:         speedBps,
		EtaSeconds:       eta,
		Direction:        direction,
		FromLabel:        fromLabel,
		State:            "active",
	}
}

func removeIDFromSlice(ids []string, target string) []string {
	out := make([]string, 0, len(ids))
	for _, existing := range ids {
		if existing != target {
			out = append(out, existing)
		}
	}
	return out
}

// ClassifyPreviewKind returns the inline preview category for a file based on filename and MIME type.
func ClassifyPreviewKind(filename, mimeType string) string {
	baseName := filepath.Base(strings.TrimSpace(filename))
	ext := strings.ToLower(filepath.Ext(baseName))
	baseMime := strings.ToLower(strings.TrimSpace(strings.Split(mimeType, ";")[0]))

	switch ext {
	case ".heic", ".heif":
		return "none"
	case ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".bmp", ".avif":
		return "image"
	case ".mp4", ".webm", ".mov", ".ogv", ".m4v":
		return "video"
	case ".mp3", ".wav", ".ogg", ".m4a", ".flac", ".aac", ".opus":
		return "audio"
	case ".pdf":
		return "pdf"
	case ".txt", ".md", ".json", ".yaml", ".yml", ".xml", ".csv", ".log",
		".ts", ".tsx", ".js", ".jsx", ".go", ".py", ".rs", ".java",
		".c", ".cpp", ".h", ".html", ".css", ".sql", ".sh", ".ps1",
		".toml", ".ini", ".env":
		return "text"
	}

	switch strings.ToLower(baseName) {
	case "license", "makefile", "dockerfile":
		return "text"
	}

	switch baseMime {
	case "image/heic", "image/heif":
		return "none"
	case "image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml", "image/bmp", "image/avif":
		return "image"
	case "application/pdf":
		return "pdf"
	case "application/json", "application/xml":
		return "text"
	}

	if strings.HasPrefix(baseMime, "video/") {
		return "video"
	}
	if strings.HasPrefix(baseMime, "audio/") {
		return "audio"
	}
	if strings.HasPrefix(baseMime, "text/") {
		return "text"
	}

	return "none"
}

func detectMimeType(filename string) string {
	ext := strings.ToLower(filepath.Ext(filename))
	switch ext {
	case ".png":
		return "image/png"
	case ".jpg", ".jpeg":
		return "image/jpeg"
	case ".webp":
		return "image/webp"
	case ".gif":
		return "image/gif"
	case ".svg":
		return "image/svg+xml"
	case ".bmp":
		return "image/bmp"
	case ".avif":
		return "image/avif"
	case ".heic":
		return "image/heic"
	case ".heif":
		return "image/heif"
	case ".mp4":
		return "video/mp4"
	case ".webm":
		return "video/webm"
	case ".mov":
		return "video/quicktime"
	case ".ogv":
		return "video/ogg"
	case ".m4v":
		return "video/x-m4v"
	case ".mp3":
		return "audio/mpeg"
	case ".wav":
		return "audio/wav"
	case ".ogg":
		return "audio/ogg"
	case ".m4a":
		return "audio/mp4"
	case ".flac":
		return "audio/flac"
	case ".aac":
		return "audio/aac"
	case ".opus":
		return "audio/opus"
	case ".pdf":
		return "application/pdf"
	case ".md":
		return "text/markdown"
	case ".json":
		return "application/json"
	case ".xml":
		return "application/xml"
	case ".ts", ".tsx":
		return "text/plain; charset=utf-8"
	}
	if ext != "" {
		if m := mime.TypeByExtension(ext); m != "" {
			return m
		}
	}
	return "application/octet-stream"
}

func cloneFileItem(in *FileItem) *FileItem {
	cp := *in
	return &cp
}

func newID() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
