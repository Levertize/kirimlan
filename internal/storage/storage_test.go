package storage

import (
	"bytes"
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSanitizeFilename(t *testing.T) {
	cases := map[string]string{
		"../../etc/passwd":             "passwd",
		"..\\..\\Windows\\system.ini":  "system.ini",
		"report:2026*final?.pdf":       "report_2026_final_.pdf",
		"CON.txt":                      "_CON.txt",
		"nul":                          "_nul",
		"   ...   ":                    "untitled",
		"photo (1).HEIC":               "photo (1).HEIC",
		"trailing-dot. ":               "trailing-dot",
	}
	for raw, want := range cases {
		got := SanitizeFilename(raw)
		if got != want {
			t.Errorf("SanitizeFilename(%q) = %q, want %q", raw, got, want)
		}
	}
}

func TestSaveStreamCollisionAndEphemeralCleanup(t *testing.T) {
	dir := t.TempDir()
	sharedSrc := filepath.Join(t.TempDir(), "host-original.txt")
	if err := os.WriteFile(sharedSrc, []byte("keep-me"), 0o644); err != nil {
		t.Fatalf("write shared src: %v", err)
	}

	mgr, err := NewManager(dir, false, 0)
	if err != nil {
		t.Fatalf("NewManager: %v", err)
	}

	// Register read-only host file.
	if _, err := mgr.AddSharedFile(sharedSrc, "Laptop"); err != nil {
		t.Fatalf("AddSharedFile: %v", err)
	}

	// Upload two files with the same name -> collision rename.
	f1, err := mgr.SaveStream(context.Background(), "notes.txt", "text/plain", "client", "iPhone", 5, strings.NewReader("hello"), nil)
	if err != nil || f1.Name != "notes.txt" {
		t.Fatalf("first upload failed: item=%+v err=%v", f1, err)
	}
	f2, err := mgr.SaveStream(context.Background(), "notes.txt", "text/plain", "client", "iPhone", 5, strings.NewReader("world"), nil)
	if err != nil || f2.Name != "notes (1).txt" {
		t.Fatalf("collision rename failed: item=%+v err=%v", f2, err)
	}

	// Remove in non-ephemeral mode keeps file on disk.
	if _, err := mgr.Remove(f1.ID); err != nil {
		t.Fatalf("Remove f1: %v", err)
	}
	if _, err := os.Stat(filepath.Join(dir, "notes.txt")); err != nil {
		t.Fatalf("expected non-ephemeral removed file to stay on disk: %v", err)
	}

	// Enable ephemeral mode live and trigger Cleanup -> received files deleted, host read-only file untouched.
	mgr.SetEphemeral(true)
	mgr.Cleanup()

	if _, err := os.Stat(filepath.Join(dir, "notes (1).txt")); !os.IsNotExist(err) {
		t.Fatalf("expected ephemeral cleanup to remove notes (1).txt, err=%v", err)
	}
	if _, err := os.Stat(sharedSrc); err != nil {
		t.Fatalf("host original file must never be deleted by ephemeral cleanup: %v", err)
	}
}

type blockingReader struct {
	ctx context.Context
}

func (b *blockingReader) Read(p []byte) (int, error) {
	<-b.ctx.Done()
	return 0, b.ctx.Err()
}

func TestSaveStreamCancelRemovesPartFile(t *testing.T) {
	dir := t.TempDir()
	mgr, err := NewManager(dir, false, 0)
	if err != nil {
		t.Fatalf("NewManager: %v", err)
	}

	ctx, cancel := context.WithCancel(context.Background())
	cancel()

	_, err = mgr.SaveStream(ctx, "huge.mp4", "video/mp4", "client", "Phone", 1024, &blockingReader{ctx: ctx}, nil)
	if !errors.Is(err, ErrTransferCanceled) {
		t.Fatalf("expected ErrTransferCanceled, got %v", err)
	}

	matches, _ := filepath.Glob(filepath.Join(dir, ".kirimlan-*.part"))
	if len(matches) != 0 {
		t.Fatalf("expected zero lingering .part files, found %v", matches)
	}
}

func TestSaveStreamMaxSizeEnforced(t *testing.T) {
	dir := t.TempDir()
	mgr, err := NewManager(dir, false, 10)
	if err != nil {
		t.Fatalf("NewManager: %v", err)
	}

	_, err = mgr.SaveStream(context.Background(), "too-big.bin", "", "client", "Phone", 20, bytes.NewReader(make([]byte, 20)), nil)
	if !errors.Is(err, ErrFileTooLarge) {
		t.Fatalf("expected ErrFileTooLarge, got %v", err)
	}
	matches, _ := filepath.Glob(filepath.Join(dir, "*"))
	if len(matches) != 0 {
		t.Fatalf("expected clean directory after oversized upload, found %v", matches)
	}
}

func TestClassifyPreviewKind(t *testing.T) {
	cases := []struct {
		name string
		mime string
		want string
	}{
		{"photo.png", "image/png", "image"},
		{"photo.jpg", "image/jpeg", "image"},
		{"photo.webp", "image/webp", "image"},
		{"anim.gif", "image/gif", "image"},
		{"logo.svg", "image/svg+xml", "image"},
		{"scan.bmp", "image/bmp", "image"},
		{"hero.avif", "image/avif", "image"},
		{"IMG_001.HEIC", "image/heic", "none"},
		{"IMG_002.heif", "image/heif", "none"},
		{"clip.mp4", "video/mp4", "video"},
		{"clip.webm", "video/webm", "video"},
		{"clip.mov", "video/quicktime", "video"},
		{"clip.ogv", "video/ogg", "video"},
		{"clip.m4v", "video/x-m4v", "video"},
		{"stream.mkv", "video/x-matroska", "video"},
		{"song.mp3", "audio/mpeg", "audio"},
		{"sound.wav", "audio/wav", "audio"},
		{"voice.ogg", "audio/ogg", "audio"},
		{"memo.m4a", "audio/mp4", "audio"},
		{"lossless.flac", "audio/flac", "audio"},
		{"track.aac", "audio/aac", "audio"},
		{"note.opus", "audio/opus", "audio"},
		{"paper.pdf", "application/pdf", "pdf"},
		{"readme.md", "text/markdown", "text"},
		{"notes.txt", "text/plain; charset=utf-8", "text"},
		{"config.json", "application/json", "text"},
		{"compose.yml", "application/octet-stream", "text"},
		{"index.ts", "video/mp2t", "text"},
		{"App.tsx", "application/octet-stream", "text"},
		{"main.go", "application/octet-stream", "text"},
		{"script.py", "application/octet-stream", "text"},
		{"page.html", "text/html", "text"},
		{"script.ps1", "application/octet-stream", "text"},
		{".env", "application/octet-stream", "text"},
		{"LICENSE", "application/octet-stream", "text"},
		{"Makefile", "application/octet-stream", "text"},
		{"Dockerfile", "application/octet-stream", "text"},
		{"archive.zip", "application/zip", "none"},
		{"setup.exe", "application/octet-stream", "none"},
		{"installer.dmg", "application/x-apple-diskimage", "none"},
	}

	for _, tc := range cases {
		got := ClassifyPreviewKind(tc.name, tc.mime)
		if got != tc.want {
			t.Errorf("ClassifyPreviewKind(%q, %q) = %q, want %q", tc.name, tc.mime, got, tc.want)
		}
	}

	// Verify HEIC uploaded via SaveStream preserves IsImage=true with PreviewKind="none".
	mgr, err := NewManager(t.TempDir(), false, 0)
	if err != nil {
		t.Fatalf("NewManager: %v", err)
	}
	heic, err := mgr.SaveStream(context.Background(), "iphone.heic", "", "client", "iPhone", 4, strings.NewReader("heic"), nil)
	if err != nil {
		t.Fatalf("SaveStream heic: %v", err)
	}
	if !heic.IsImage || heic.PreviewKind != "none" {
		t.Fatalf("expected HEIC IsImage=true PreviewKind=none, got IsImage=%v PreviewKind=%q", heic.IsImage, heic.PreviewKind)
	}
}

func TestRemoveRestoreAndEphemeralCleanup(t *testing.T) {
	// 1. Normal mode remove -> restore ordering and missing-disk rejection.
	normalDir := t.TempDir()
	mgr, err := NewManager(normalDir, false, 0)
	if err != nil {
		t.Fatalf("NewManager normal: %v", err)
	}

	f1, err := mgr.SaveStream(context.Background(), "first.txt", "text/plain", "client", "Phone", 3, strings.NewReader("one"), nil)
	if err != nil {
		t.Fatalf("SaveStream f1: %v", err)
	}
	f2, err := mgr.SaveStream(context.Background(), "second.txt", "text/plain", "client", "Phone", 3, strings.NewReader("two"), nil)
	if err != nil {
		t.Fatalf("SaveStream f2: %v", err)
	}

	if _, err := mgr.Remove(f1.ID); err != nil {
		t.Fatalf("Remove f1: %v", err)
	}
	if _, err := mgr.Remove(f2.ID); err != nil {
		t.Fatalf("Remove f2: %v", err)
	}

	removed := mgr.RemovedList()
	if len(removed) != 2 || removed[0].ID != f2.ID || removed[1].ID != f1.ID {
		t.Fatalf("expected removed newest-first [%s, %s], got %+v", f2.ID, f1.ID, removed)
	}

	restored, err := mgr.Restore(f1.ID)
	if err != nil {
		t.Fatalf("Restore f1: %v", err)
	}
	if restored.ID != f1.ID {
		t.Fatalf("expected restored ID %s, got %s", f1.ID, restored.ID)
	}
	active := mgr.List()
	if len(active) != 1 || active[0].ID != f1.ID {
		t.Fatalf("expected active list [%s], got %+v", f1.ID, active)
	}

	// If disk file disappears before restore, Restore returns ErrFileNotFound.
	if err := os.Remove(filepath.Join(normalDir, "second.txt")); err != nil {
		t.Fatalf("remove second.txt: %v", err)
	}
	if _, err := mgr.Restore(f2.ID); !errors.Is(err, ErrFileNotFound) {
		t.Fatalf("expected ErrFileNotFound when disk file missing, got %v", err)
	}

	// 2. Ephemeral mode remove -> restore -> remove -> Cleanup deletes soft-deleted & active files, preserves readOnly.
	sharedPath := filepath.Join(t.TempDir(), "host-shared.pdf")
	if err := os.WriteFile(sharedPath, []byte("%PDF-1.4"), 0o644); err != nil {
		t.Fatalf("write sharedPath: %v", err)
	}

	ephemMgr, err := NewManager("", true, 0)
	if err != nil {
		t.Fatalf("NewManager ephemeral: %v", err)
	}
	sharedItem, err := ephemMgr.AddSharedFile(sharedPath, "Laptop")
	if err != nil {
		t.Fatalf("AddSharedFile: %v", err)
	}
	if sharedItem.PreviewKind != "pdf" {
		t.Fatalf("expected shared pdf previewKind=pdf, got %q", sharedItem.PreviewKind)
	}

	efActive, err := ephemMgr.SaveStream(context.Background(), "active.txt", "text/plain", "client", "Phone", 6, strings.NewReader("active"), nil)
	if err != nil {
		t.Fatalf("SaveStream active: %v", err)
	}
	efSoft, err := ephemMgr.SaveStream(context.Background(), "soft.txt", "text/plain", "client", "Phone", 4, strings.NewReader("soft"), nil)
	if err != nil {
		t.Fatalf("SaveStream soft: %v", err)
	}
	_, softDiskPath, err := ephemMgr.Get(efSoft.ID)
	if err != nil {
		t.Fatalf("Get efSoft: %v", err)
	}
	_, activeDiskPath, err := ephemMgr.Get(efActive.ID)
	if err != nil {
		t.Fatalf("Get efActive: %v", err)
	}

	// Soft-delete in ephemeral mode keeps file on disk so Undo Restore works.
	if _, err := ephemMgr.Remove(efSoft.ID); err != nil {
		t.Fatalf("Remove efSoft: %v", err)
	}
	if _, err := os.Stat(softDiskPath); err != nil {
		t.Fatalf("expected soft-deleted ephemeral file to remain on disk for undo: %v", err)
	}
	if _, err := ephemMgr.Restore(efSoft.ID); err != nil {
		t.Fatalf("Restore efSoft: %v", err)
	}
	// Remove both efSoft and read-only sharedItem before Cleanup.
	if _, err := ephemMgr.Remove(efSoft.ID); err != nil {
		t.Fatalf("Remove efSoft second time: %v", err)
	}
	if _, err := ephemMgr.Remove(sharedItem.ID); err != nil {
		t.Fatalf("Remove sharedItem: %v", err)
	}

	ephemMgr.Cleanup()

	if _, err := os.Stat(activeDiskPath); !os.IsNotExist(err) {
		t.Fatalf("expected Cleanup to delete active ephemeral file, err=%v", err)
	}
	if _, err := os.Stat(softDiskPath); !os.IsNotExist(err) {
		t.Fatalf("expected Cleanup to delete soft-deleted ephemeral file, err=%v", err)
	}
	if _, err := os.Stat(sharedPath); err != nil {
		t.Fatalf("expected Cleanup to preserve readOnly shared file even when soft-deleted: %v", err)
	}
}

var _ io.Reader = (*blockingReader)(nil)
