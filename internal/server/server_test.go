package server

import (
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/Levertize/kirimlan/internal/netinfo"
	"github.com/Levertize/kirimlan/internal/security"
	"github.com/Levertize/kirimlan/internal/storage"
	"github.com/Levertize/kirimlan/internal/ws"
)

func setupTestServer(t *testing.T, pinOn bool, pin string) (*Server, *security.AuthManager, *storage.Manager) {
	t.Helper()
	auth, err := security.NewAuthManager(pinOn, pin)
	if err != nil {
		t.Fatalf("NewAuthManager: %v", err)
	}
	store, err := storage.NewManager(t.TempDir(), false, 0)
	if err != nil {
		t.Fatalf("NewManager: %v", err)
	}
	hub := ws.NewHub()
	srv := New(Config{
		Port: 54120,
		Interfaces: []netinfo.InterfaceInfo{
			{Name: "Wi-Fi", IP: "192.168.1.24", Active: true},
		},
		Auth:    auth,
		Storage: store,
		Hub:     hub,
	})
	return srv, auth, store
}

func TestPairUploadDownloadAndHostIsolation(t *testing.T) {
	srv, auth, _ := setupTestServer(t, true, "4829")
	handler := srv.Handler()

	// 1. Unauthenticated /api/files returns 401.
	req := httptest.NewRequest(http.MethodGet, "/api/files", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for unauth files list, got %d", rec.Code)
	}

	// 2. Client pairs with token + PIN from LAN IP.
	pairBody := `{"token":"` + auth.PairToken() + `","pin":"4829","deviceName":"iPhone 15"}`
	req = httptest.NewRequest(http.MethodPost, "/api/pair", strings.NewReader(pairBody))
	req.RemoteAddr = "192.168.1.55:51000"
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on valid client pair, got %d: %s", rec.Code, rec.Body.String())
	}
	cookies := rec.Result().Cookies()
	if len(cookies) == 0 {
		t.Fatalf("expected HttpOnly session cookie")
	}
	clientCookie := cookies[0]

	// 3. Client cannot hit host-only endpoint (/api/host/pin).
	req = httptest.NewRequest(http.MethodPost, "/api/host/pin", strings.NewReader(`{"enabled":false}`))
	req.RemoteAddr = "192.168.1.55:51000"
	req.AddCookie(clientCookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for client calling host-only endpoint, got %d", rec.Code)
	}

	// 4. Client uploads a file via streaming multipart.
	var mp bytes.Buffer
	mw := multipart.NewWriter(&mp)
	fw, err := mw.CreateFormFile("file", "hello.txt")
	if err != nil {
		t.Fatalf("CreateFormFile: %v", err)
	}
	_, _ = fw.Write([]byte("lan-drop-payload"))
	_ = mw.Close()

	req = httptest.NewRequest(http.MethodPost, "/api/upload", &mp)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.RemoteAddr = "192.168.1.55:51000"
	req.AddCookie(clientCookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on upload, got %d: %s", rec.Code, rec.Body.String())
	}

	var upResp struct {
		Files []storage.FileItem `json:"files"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &upResp); err != nil || len(upResp.Files) != 1 {
		t.Fatalf("unexpected upload response: %s", rec.Body.String())
	}
	fileID := upResp.Files[0].ID

	// 5. Download roundtrip verifies exact bytes.
	req = httptest.NewRequest(http.MethodGet, "/api/files/"+fileID+"/download", nil)
	req.AddCookie(clientCookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on download, got %d", rec.Code)
	}
	body, _ := io.ReadAll(rec.Body)
	if string(body) != "lan-drop-payload" {
		t.Fatalf("unexpected downloaded payload: %q", string(body))
	}

	// 6. Loopback host pairs and toggles ephemeral mode.
	hostBody := `{"token":"` + auth.HostToken() + `"}`
	req = httptest.NewRequest(http.MethodPost, "/api/pair", strings.NewReader(hostBody))
	req.RemoteAddr = "127.0.0.1:52000"
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on loopback host pair, got %d", rec.Code)
	}
	hostCookie := rec.Result().Cookies()[0]

	req = httptest.NewRequest(http.MethodPost, "/api/host/ephemeral", strings.NewReader(`{"enabled":true}`))
	req.RemoteAddr = "127.0.0.1:52000"
	req.AddCookie(hostCookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on host ephemeral toggle, got %d: %s", rec.Code, rec.Body.String())
	}

	// 7. /api/host/claim rejects LAN IPs and cross-origin requests, succeeds on same-origin loopback.
	req = httptest.NewRequest(http.MethodPost, "/api/host/claim", nil)
	req.RemoteAddr = "192.168.1.55:53000"
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for LAN IP calling /api/host/claim, got %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodPost, "/api/host/claim", nil)
	req.Host = "127.0.0.1:54120"
	req.Header.Set("Origin", "https://evil.example")
	req.RemoteAddr = "127.0.0.1:53001"
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for cross-origin /api/host/claim, got %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodPost, "/api/host/claim", nil)
	req.Host = "127.0.0.1:54120"
	req.Header.Set("Origin", "http://127.0.0.1:54120")
	req.RemoteAddr = "127.0.0.1:53002"
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for same-origin loopback /api/host/claim, got %d: %s", rec.Code, rec.Body.String())
	}
}

func uploadTestFile(t *testing.T, handler http.Handler, cookie *http.Cookie, filename string, content []byte) storage.FileItem {
	t.Helper()
	var mp bytes.Buffer
	mw := multipart.NewWriter(&mp)
	fw, err := mw.CreateFormFile("file", filename)
	if err != nil {
		t.Fatalf("CreateFormFile(%s): %v", filename, err)
	}
	if _, err := fw.Write(content); err != nil {
		t.Fatalf("Write(%s): %v", filename, err)
	}
	_ = mw.Close()

	req := httptest.NewRequest(http.MethodPost, "/api/upload", &mp)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.RemoteAddr = "192.168.1.55:51000"
	req.AddCookie(cookie)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("upload %s failed: status=%d body=%s", filename, rec.Code, rec.Body.String())
	}

	var resp struct {
		Files []storage.FileItem `json:"files"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil || len(resp.Files) != 1 {
		t.Fatalf("unexpected upload response for %s: %s", filename, rec.Body.String())
	}
	return resp.Files[0]
}

func TestDeleteRestoreAndMultiFormatPreview(t *testing.T) {
	srv, auth, _ := setupTestServer(t, false, "")
	handler := srv.Handler()

	// Pair client.
	pairBody := `{"token":"` + auth.PairToken() + `","deviceName":"Pixel"}`
	req := httptest.NewRequest(http.MethodPost, "/api/pair", strings.NewReader(pairBody))
	req.RemoteAddr = "192.168.1.77:51000"
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("pair failed: %d %s", rec.Code, rec.Body.String())
	}
	cookie := rec.Result().Cookies()[0]

	// 1. Text/HTML preview serves as safe text/plain.
	htmlItem := uploadTestFile(t, handler, cookie, "snippet.html", []byte("<script>alert(1)</script>"))
	if htmlItem.PreviewKind != "text" {
		t.Fatalf("expected html previewKind=text, got %q", htmlItem.PreviewKind)
	}
	req = httptest.NewRequest(http.MethodGet, "/api/files/"+htmlItem.ID+"/preview", nil)
	req.AddCookie(cookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for text preview, got %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "text/plain; charset=utf-8" {
		t.Fatalf("expected text/plain; charset=utf-8, got %q", ct)
	}
	if rec.Header().Get("X-Preview-Truncated") != "" {
		t.Fatalf("expected no truncation header for small text file")
	}
	if rec.Body.String() != "<script>alert(1)</script>" {
		t.Fatalf("unexpected text preview body: %q", rec.Body.String())
	}

	// 2. Oversized text file is capped at 512 KB with X-Preview-Truncated: true.
	bigText := bytes.Repeat([]byte("a"), 512*1024+1024)
	bigItem := uploadTestFile(t, handler, cookie, "large.log", bigText)
	req = httptest.NewRequest(http.MethodGet, "/api/files/"+bigItem.ID+"/preview", nil)
	req.AddCookie(cookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for large text preview, got %d", rec.Code)
	}
	if rec.Header().Get("X-Preview-Truncated") != "true" {
		t.Fatalf("expected X-Preview-Truncated=true")
	}
	if rec.Body.Len() != 512*1024 {
		t.Fatalf("expected truncated preview body of 524288 bytes, got %d", rec.Body.Len())
	}

	// 3. SVG image sets strict sandbox CSP header.
	svgItem := uploadTestFile(t, handler, cookie, "icon.svg", []byte(`<svg xmlns="http://www.w3.org/2000/svg"></svg>`))
	req = httptest.NewRequest(http.MethodGet, "/api/files/"+svgItem.ID+"/preview", nil)
	req.AddCookie(cookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for svg preview, got %d", rec.Code)
	}
	csp := rec.Header().Get("Content-Security-Policy")
	if !strings.Contains(csp, "default-src 'none'") || !strings.Contains(csp, "sandbox") {
		t.Fatalf("expected strict sandbox CSP for SVG, got %q", csp)
	}

	// 4. Video supports inline headers and HTTP Range (206 Partial Content).
	videoPayload := []byte("0123456789ABCDEF")
	videoItem := uploadTestFile(t, handler, cookie, "demo.mp4", videoPayload)
	if videoItem.PreviewKind != "video" {
		t.Fatalf("expected video previewKind=video, got %q", videoItem.PreviewKind)
	}
	req = httptest.NewRequest(http.MethodGet, "/api/files/"+videoItem.ID+"/preview", nil)
	req.Header.Set("Range", "bytes=0-3")
	req.AddCookie(cookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusPartialContent {
		t.Fatalf("expected 206 Partial Content for video range request, got %d", rec.Code)
	}
	if rec.Header().Get("Content-Disposition") != "inline" {
		t.Fatalf("expected Content-Disposition=inline, got %q", rec.Header().Get("Content-Disposition"))
	}
	if rec.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Fatalf("expected nosniff header")
	}
	if rec.Body.String() != "0123" {
		t.Fatalf("expected range body %q, got %q", "0123", rec.Body.String())
	}

	// 5. PDF returns inline headers and application/pdf.
	pdfItem := uploadTestFile(t, handler, cookie, "slides.pdf", []byte("%PDF-1.7\n"))
	if pdfItem.PreviewKind != "pdf" {
		t.Fatalf("expected pdf previewKind=pdf, got %q", pdfItem.PreviewKind)
	}
	req = httptest.NewRequest(http.MethodGet, "/api/files/"+pdfItem.ID+"/preview", nil)
	req.AddCookie(cookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for pdf preview, got %d", rec.Code)
	}
	if rec.Header().Get("Content-Disposition") != "inline" || rec.Header().Get("Content-Type") != "application/pdf" {
		t.Fatalf("unexpected pdf headers: disposition=%q ct=%q", rec.Header().Get("Content-Disposition"), rec.Header().Get("Content-Type"))
	}

	// 6. Non-previewable binary returns 404.
	zipItem := uploadTestFile(t, handler, cookie, "bundle.zip", []byte("PK\x03\x04"))
	if zipItem.PreviewKind != "none" {
		t.Fatalf("expected zip previewKind=none, got %q", zipItem.PreviewKind)
	}
	req = httptest.NewRequest(http.MethodGet, "/api/files/"+zipItem.ID+"/preview", nil)
	req.AddCookie(cookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for non-previewable zip, got %d", rec.Code)
	}

	// 7. DELETE /api/files/{id} -> appears in removedFiles -> POST /api/files/{id}/restore -> returns to active files.
	req = httptest.NewRequest(http.MethodDelete, "/api/files/"+pdfItem.ID, nil)
	req.AddCookie(cookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on DELETE, got %d: %s", rec.Code, rec.Body.String())
	}

	req = httptest.NewRequest(http.MethodGet, "/api/files", nil)
	req.AddCookie(cookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	var listResp struct {
		Files        []storage.FileItem `json:"files"`
		RemovedFiles []storage.FileItem `json:"removedFiles"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &listResp); err != nil {
		t.Fatalf("unmarshal /api/files: %v", err)
	}
	if len(listResp.RemovedFiles) != 1 || listResp.RemovedFiles[0].ID != pdfItem.ID {
		t.Fatalf("expected pdfItem in removedFiles, got %+v", listResp.RemovedFiles)
	}

	req = httptest.NewRequest(http.MethodPost, "/api/files/"+pdfItem.ID+"/restore", nil)
	req.AddCookie(cookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on restore, got %d: %s", rec.Code, rec.Body.String())
	}
	var restoreResp struct {
		File storage.FileItem `json:"file"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &restoreResp); err != nil || restoreResp.File.ID != pdfItem.ID {
		t.Fatalf("unexpected restore response: %s", rec.Body.String())
	}

	req = httptest.NewRequest(http.MethodGet, "/api/files", nil)
	req.AddCookie(cookie)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	listResp.Files = nil
	listResp.RemovedFiles = nil
	if err := json.Unmarshal(rec.Body.Bytes(), &listResp); err != nil {
		t.Fatalf("unmarshal /api/files after restore: %v", err)
	}
	if len(listResp.RemovedFiles) != 0 {
		t.Fatalf("expected 0 removedFiles after restore, got %d", len(listResp.RemovedFiles))
	}
	if len(listResp.Files) == 0 || listResp.Files[0].ID != pdfItem.ID {
		t.Fatalf("expected restored file prepended at top of queue, got %+v", listResp.Files)
	}
}
