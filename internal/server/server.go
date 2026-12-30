package server

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/Levertize/kirimlan/internal/netinfo"
	"github.com/Levertize/kirimlan/internal/security"
	"github.com/Levertize/kirimlan/internal/storage"
	"github.com/Levertize/kirimlan/internal/ws"
	"github.com/coder/websocket"
)

type Config struct {
	Port       int
	Interfaces []netinfo.InterfaceInfo
	Auth       *security.AuthManager
	Storage    *storage.Manager
	Hub        *ws.Hub
	OnShutdown func() // invoked asynchronously when host triggers /api/host/shutdown
}

type Server struct {
	mu         sync.RWMutex
	port       int
	interfaces []netinfo.InterfaceInfo
	activeIP   string
	auth       *security.AuthManager
	storage    *storage.Manager
	hub        *ws.Hub
	onShutdown func()
	closing    atomic.Bool
	mux        *http.ServeMux
}

func New(cfg Config) *Server {
	activeIP := "127.0.0.1"
	ifaces := make([]netinfo.InterfaceInfo, len(cfg.Interfaces))
	copy(ifaces, cfg.Interfaces)
	for i := range ifaces {
		if ifaces[i].Active {
			activeIP = ifaces[i].IP
			break
		}
	}
	if activeIP == "127.0.0.1" && len(ifaces) > 0 {
		ifaces[0].Active = true
		activeIP = ifaces[0].IP
	}

	s := &Server{
		port:       cfg.Port,
		interfaces: ifaces,
		activeIP:   activeIP,
		auth:       cfg.Auth,
		storage:    cfg.Storage,
		hub:        cfg.Hub,
		onShutdown: cfg.OnShutdown,
		mux:        http.NewServeMux(),
	}
	s.registerRoutes()
	return s
}

func (s *Server) SetPort(port int) {
	s.mu.Lock()
	s.port = port
	s.mu.Unlock()
}

func (s *Server) ActiveLANURL() string {
	s.mu.RLock()
	ip := s.activeIP
	port := s.port
	s.mu.RUnlock()
	return fmt.Sprintf("http://%s:%d/?t=%s", ip, port, url.QueryEscape(s.auth.PairToken()))
}

func (s *Server) ActiveDisplayURL() string {
	s.mu.RLock()
	ip := s.activeIP
	port := s.port
	s.mu.RUnlock()
	return fmt.Sprintf("http://%s:%d", ip, port)
}

func (s *Server) HostURL() string {
	s.mu.RLock()
	port := s.port
	s.mu.RUnlock()
	return fmt.Sprintf("http://127.0.0.1:%d/?h=%s", port, url.QueryEscape(s.auth.HostToken()))
}

func (s *Server) Handler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		s.mux.ServeHTTP(w, r)
	})
}

func (s *Server) BeginShutdown(reason string) {
	if s.closing.Swap(true) {
		return
	}
	s.hub.CloseAll(reason)
	s.storage.Cleanup()
	s.auth.Destroy()
}

func (s *Server) registerRoutes() {
	s.mux.HandleFunc("GET /api/session", s.handleGetSession)
	s.mux.HandleFunc("POST /api/pair", s.handlePair)
	s.mux.HandleFunc("POST /api/host/claim", s.handleClaimHost)
	s.mux.HandleFunc("GET /api/files", s.requireAuth(s.handleListFiles))
	s.mux.HandleFunc("POST /api/upload", s.requireAuth(s.handleUpload))
	s.mux.HandleFunc("GET /api/files/{id}/download", s.requireAuth(s.handleDownloadFile))
	s.mux.HandleFunc("GET /api/files/{id}/preview", s.requireAuth(s.handlePreviewFile))
	s.mux.HandleFunc("POST /api/files/{id}/restore", s.requireAuth(s.handleRestoreFile))
	s.mux.HandleFunc("DELETE /api/files/{id}", s.requireAuth(s.handleDeleteFile))
	s.mux.HandleFunc("POST /api/transfers/{id}/cancel", s.requireAuth(s.handleCancelTransfer))

	s.mux.HandleFunc("POST /api/host/pin", s.requireHost(s.handleHostPIN))
	s.mux.HandleFunc("POST /api/host/ephemeral", s.requireHost(s.handleHostEphemeral))
	s.mux.HandleFunc("POST /api/host/interface", s.requireHost(s.handleHostInterface))
	s.mux.HandleFunc("POST /api/host/shutdown", s.requireHost(s.handleHostShutdown))

	s.mux.HandleFunc("GET /ws", s.requireAuth(s.handleWebSocket))

	s.mux.Handle("/", newSPAHandler())
}

type authedHandler func(w http.ResponseWriter, r *http.Request, sess *security.Session)

func (s *Server) requireAuth(next authedHandler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if s.closing.Load() {
			writeError(w, http.StatusServiceUnavailable, "SESSION_CLOSED", "This KirimLAN session has ended.", 0)
			return
		}
		sess, ok := s.auth.GetSessionFromRequest(r)
		if !ok {
			writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentication required.", 0)
			return
		}
		next(w, r, sess)
	}
}

func (s *Server) requireHost(next authedHandler) http.HandlerFunc {
	return s.requireAuth(func(w http.ResponseWriter, r *http.Request, sess *security.Session) {
		if sess.Role != security.RoleHost || !security.IsLoopbackIP(security.ClientIPFromRequest(r)) {
			writeError(w, http.StatusForbidden, "HOST_ONLY", "This control is restricted to the local host laptop.", 0)
			return
		}
		next(w, r, sess)
	})
}

func (s *Server) handleGetSession(w http.ResponseWriter, r *http.Request) {
	if s.closing.Load() {
		writeError(w, http.StatusServiceUnavailable, "SESSION_CLOSED", "This KirimLAN session has ended.", 0)
		return
	}

	sess, authed := s.auth.GetSessionFromRequest(r)
	pinEnabled, pinCode := s.auth.PINStatus()
	isLoopback := security.IsLoopbackIP(security.ClientIPFromRequest(r))

	resp := map[string]any{
		"authenticated": authed,
		"pinRequired":   pinEnabled,
		"ephemeral":     s.storage.IsEphemeral(),
		"saveDir":       s.storage.DisplayDir(),
		"canClaimHost":  !authed && isLoopback,
	}
	if authed {
		resp["role"] = sess.Role
		resp["deviceName"] = sess.DeviceName
		if sess.Role == security.RoleHost {
			resp["lanUrl"] = s.ActiveLANURL()
			resp["displayUrl"] = s.ActiveDisplayURL()
			resp["interfaces"] = s.interfacesCopy()
			if pinEnabled {
				resp["pin"] = pinCode
			}
		}
	}
	writeJSON(w, http.StatusOK, resp)
}

func (s *Server) handlePair(w http.ResponseWriter, r *http.Request) {
	if s.closing.Load() {
		writeError(w, http.StatusServiceUnavailable, "SESSION_CLOSED", "This KirimLAN session has ended.", 0)
		return
	}

	var req struct {
		Token      string `json:"token"`
		PIN        string `json:"pin"`
		DeviceName string `json:"deviceName"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_JSON", "Invalid request body.", 0)
		return
	}

	deviceName := strings.TrimSpace(req.DeviceName)
	if deviceName == "" {
		deviceName = parseDeviceLabel(r.UserAgent())
	}

	clientIP := security.ClientIPFromRequest(r)
	sess, retryAfter, err := s.auth.Pair(clientIP, req.Token, req.PIN, deviceName)
	if err != nil {
		switch {
		case errors.Is(err, security.ErrRateLimited):
			secs := int(math.Ceil(retryAfter.Seconds()))
			if secs < 1 {
				secs = 1
			}
			w.Header().Set("Retry-After", strconv.Itoa(secs))
			writeError(w, http.StatusTooManyRequests, "RATE_LIMITED", fmt.Sprintf("Too many failed attempts. Try again in %ds.", secs), secs)
		case errors.Is(err, security.ErrPINRequired):
			writeError(w, http.StatusUnauthorized, "PIN_REQUIRED", "Enter the 4-digit PIN shown on the host laptop.", 0)
		case errors.Is(err, security.ErrInvalidPIN):
			writeError(w, http.StatusUnauthorized, "INVALID_PIN", "Incorrect 4-digit PIN. Please check the host screen and try again.", 0)
		default:
			writeError(w, http.StatusUnauthorized, "INVALID_TOKEN", "Pairing link is invalid or expired. Scan the QR code again.", 0)
		}
		return
	}

	security.WriteSessionCookie(w, sess.ID)
	pinEnabled, pinCode := s.auth.PINStatus()
	resp := map[string]any{
		"authenticated": true,
		"role":          sess.Role,
		"deviceName":    sess.DeviceName,
		"pinRequired":   pinEnabled,
		"ephemeral":     s.storage.IsEphemeral(),
		"saveDir":       s.storage.DisplayDir(),
	}
	if sess.Role == security.RoleHost {
		resp["lanUrl"] = s.ActiveLANURL()
		resp["displayUrl"] = s.ActiveDisplayURL()
		resp["interfaces"] = s.interfacesCopy()
		if pinEnabled {
			resp["pin"] = pinCode
		}
	}
	writeJSON(w, http.StatusOK, resp)
}

func (s *Server) handleClaimHost(w http.ResponseWriter, r *http.Request) {
	if s.closing.Load() {
		writeError(w, http.StatusServiceUnavailable, "SESSION_CLOSED", "This KirimLAN session has ended.", 0)
		return
	}

	clientIP := security.ClientIPFromRequest(r)
	if !security.IsLoopbackIP(clientIP) {
		writeError(w, http.StatusForbidden, "HOST_ONLY", "Local host access is restricted to loopback on this laptop.", 0)
		return
	}

	if origin := r.Header.Get("Origin"); origin != "" {
		u, err := url.Parse(origin)
		if err != nil || !strings.EqualFold(u.Host, r.Host) {
			writeError(w, http.StatusForbidden, "INVALID_ORIGIN", "Cross-origin host claim is not allowed.", 0)
			return
		}
	}

	deviceName := parseDeviceLabel(r.UserAgent())
	sess, _, err := s.auth.Pair(clientIP, s.auth.HostToken(), "", deviceName)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "HOST_CLAIM_FAILED", "Failed to start local host session.", 0)
		return
	}

	security.WriteSessionCookie(w, sess.ID)
	pinEnabled, pinCode := s.auth.PINStatus()
	resp := map[string]any{
		"authenticated": true,
		"role":          sess.Role,
		"deviceName":    sess.DeviceName,
		"pinRequired":   pinEnabled,
		"ephemeral":     s.storage.IsEphemeral(),
		"saveDir":       s.storage.DisplayDir(),
		"lanUrl":        s.ActiveLANURL(),
		"displayUrl":    s.ActiveDisplayURL(),
		"interfaces":    s.interfacesCopy(),
	}
	if pinEnabled {
		resp["pin"] = pinCode
	}
	writeJSON(w, http.StatusOK, resp)
}

func (s *Server) handleListFiles(w http.ResponseWriter, r *http.Request, _ *security.Session) {
	writeJSON(w, http.StatusOK, map[string]any{
		"files":           s.storage.List(),
		"removedFiles":    s.storage.RemovedList(),
		"activeTransfers": s.storage.ActiveTransfers(),
	})
}

func (s *Server) handleUpload(w http.ResponseWriter, r *http.Request, sess *security.Session) {
	mr, err := r.MultipartReader()
	if err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_MULTIPART", "Expected multipart/form-data upload.", 0)
		return
	}

	expectedSize := int64(-1)
	if hdr := r.Header.Get("X-File-Size"); hdr != "" {
		if parsed, err := strconv.ParseInt(hdr, 10, 64); err == nil && parsed > 0 {
			expectedSize = parsed
		}
	}
	if expectedSize <= 0 {
		if qs := r.URL.Query().Get("size"); qs != "" {
			if parsed, err := strconv.ParseInt(qs, 10, 64); err == nil && parsed > 0 {
				expectedSize = parsed
			}
		}
	}

	var uploaded []*storage.FileItem
	source := string(sess.Role)

	for {
		part, err := mr.NextPart()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			writeError(w, http.StatusBadRequest, "UPLOAD_READ_ERROR", "Upload stream interrupted.", 0)
			return
		}

		if part.FileName() == "" {
			// Check for optional declared size field sent prior to the file part.
			if part.FormName() == "size" {
				raw, _ := io.ReadAll(io.LimitReader(part, 32))
				if parsed, perr := strconv.ParseInt(strings.TrimSpace(string(raw)), 10, 64); perr == nil && parsed > 0 {
					expectedSize = parsed
				}
			}
			_ = part.Close()
			continue
		}

		partExpected := expectedSize
		if partExpected <= 0 && r.ContentLength > 0 {
			partExpected = r.ContentLength
		}

		item, saveErr := s.storage.SaveStream(
			r.Context(),
			part.FileName(),
			part.Header.Get("Content-Type"),
			source,
			sess.DeviceName,
			partExpected,
			part,
			func(p storage.TransferProgress) {
				s.hub.Broadcast("transfer:progress", p)
			},
		)
		_ = part.Close()

		if saveErr != nil {
			switch {
			case errors.Is(saveErr, storage.ErrFileTooLarge):
				writeError(w, http.StatusRequestEntityTooLarge, "FILE_TOO_LARGE", "File exceeds the configured maximum size limit.", 0)
			case errors.Is(saveErr, storage.ErrTransferCanceled):
				writeError(w, 499, "TRANSFER_CANCELED", "Upload was canceled.", 0)
			default:
				writeError(w, http.StatusInternalServerError, "UPLOAD_FAILED", "Failed to save uploaded file.", 0)
			}
			return
		}

		uploaded = append(uploaded, item)
		s.hub.Broadcast("file:added", item)
	}

	if len(uploaded) == 0 {
		writeError(w, http.StatusBadRequest, "NO_FILES", "No files were included in the upload.", 0)
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"files": uploaded,
	})
}

func (s *Server) handleDownloadFile(w http.ResponseWriter, r *http.Request, _ *security.Session) {
	id := r.PathValue("id")
	item, diskPath, err := s.storage.Get(id)
	if err != nil {
		writeError(w, http.StatusNotFound, "FILE_NOT_FOUND", "File is no longer available in this session.", 0)
		return
	}

	f, err := os.Open(diskPath)
	if err != nil {
		writeError(w, http.StatusNotFound, "FILE_MISSING", "Underlying file could not be read from disk.", 0)
		return
	}
	defer f.Close()

	info, err := f.Stat()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "STAT_FAILED", "Failed to read file metadata.", 0)
		return
	}

	safeASCII := asciiFallbackName(item.Name)
	encodedUTF8 := url.PathEscape(item.Name)
	w.Header().Set("Content-Type", item.MimeType)
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"; filename*=UTF-8''%s`, safeASCII, encodedUTF8))
	w.Header().Set("X-Content-Type-Options", "nosniff")
	http.ServeContent(w, r, item.Name, info.ModTime(), f)
}

const maxTextPreviewBytes int64 = 512 * 1024

func (s *Server) handlePreviewFile(w http.ResponseWriter, r *http.Request, _ *security.Session) {
	id := r.PathValue("id")
	item, diskPath, err := s.storage.Get(id)
	if err != nil || item.PreviewKind == "" || item.PreviewKind == "none" {
		http.NotFound(w, r)
		return
	}
	f, err := os.Open(diskPath)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()

	info, err := f.Stat()
	if err != nil {
		http.NotFound(w, r)
		return
	}

	w.Header().Set("Content-Disposition", "inline")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "private, max-age=300")

	if item.PreviewKind == "text" {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		if item.Size > maxTextPreviewBytes || info.Size() > maxTextPreviewBytes {
			w.Header().Set("X-Preview-Truncated", "true")
		}
		w.WriteHeader(http.StatusOK)
		if r.Method != http.MethodHead {
			_, _ = io.Copy(w, io.LimitReader(f, maxTextPreviewBytes))
		}
		return
	}

	baseMime := strings.ToLower(strings.TrimSpace(strings.Split(item.MimeType, ";")[0]))
	if item.PreviewKind == "image" && baseMime == "image/svg+xml" {
		w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox")
	}

	w.Header().Set("Content-Type", item.MimeType)
	http.ServeContent(w, r, item.Name, info.ModTime(), f)
}

func (s *Server) handleRestoreFile(w http.ResponseWriter, r *http.Request, _ *security.Session) {
	id := r.PathValue("id")
	restored, err := s.storage.Restore(id)
	if err != nil {
		writeError(w, http.StatusNotFound, "FILE_NOT_FOUND", "File cannot be restored.", 0)
		return
	}
	s.hub.Broadcast("file:added", restored)
	s.hub.Broadcast("file:restored", map[string]string{"id": id})
	writeJSON(w, http.StatusOK, map[string]any{"file": restored})
}

func (s *Server) handleDeleteFile(w http.ResponseWriter, r *http.Request, _ *security.Session) {
	id := r.PathValue("id")
	if _, err := s.storage.Remove(id); err != nil {
		writeError(w, http.StatusNotFound, "FILE_NOT_FOUND", "File not found.", 0)
		return
	}
	s.hub.Broadcast("file:removed", map[string]string{"id": id})
	writeJSON(w, http.StatusOK, map[string]any{"removed": id})
}

func (s *Server) handleCancelTransfer(w http.ResponseWriter, r *http.Request, _ *security.Session) {
	id := r.PathValue("id")
	if !s.storage.CancelTransfer(id) {
		writeError(w, http.StatusNotFound, "TRANSFER_NOT_FOUND", "Transfer is not currently active.", 0)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"canceled": id})
}

func (s *Server) handleHostPIN(w http.ResponseWriter, r *http.Request, _ *security.Session) {
	var req struct {
		Enabled bool   `json:"enabled"`
		PIN     string `json:"pin"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1024)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_JSON", "Invalid request body.", 0)
		return
	}

	code, err := s.auth.SetPIN(req.Enabled, req.PIN)
	if err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_PIN_FORMAT", "PIN must be exactly 4 numeric digits.", 0)
		return
	}

	s.hub.Broadcast("session:config", map[string]any{
		"pinRequired": req.Enabled,
		"ephemeral":   s.storage.IsEphemeral(),
		"saveDir":     s.storage.DisplayDir(),
	})

	writeJSON(w, http.StatusOK, map[string]any{
		"enabled": req.Enabled,
		"pin":     code,
	})
}

func (s *Server) handleHostEphemeral(w http.ResponseWriter, r *http.Request, _ *security.Session) {
	var req struct {
		Enabled bool `json:"enabled"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1024)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_JSON", "Invalid request body.", 0)
		return
	}

	s.storage.SetEphemeral(req.Enabled)
	pinEnabled, _ := s.auth.PINStatus()
	s.hub.Broadcast("session:config", map[string]any{
		"pinRequired": pinEnabled,
		"ephemeral":   req.Enabled,
		"saveDir":     s.storage.DisplayDir(),
	})

	writeJSON(w, http.StatusOK, map[string]any{
		"ephemeral": req.Enabled,
		"saveDir":   s.storage.DisplayDir(),
	})
}

func (s *Server) handleHostInterface(w http.ResponseWriter, r *http.Request, _ *security.Session) {
	var req struct {
		IP string `json:"ip"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1024)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_JSON", "Invalid request body.", 0)
		return
	}

	s.mu.Lock()
	found := false
	for i := range s.interfaces {
		if s.interfaces[i].IP == req.IP {
			found = true
		}
	}
	if !found {
		s.mu.Unlock()
		writeError(w, http.StatusBadRequest, "UNKNOWN_INTERFACE", "Selected IP interface is not available.", 0)
		return
	}
	for i := range s.interfaces {
		s.interfaces[i].Active = s.interfaces[i].IP == req.IP
	}
	s.activeIP = req.IP
	ifacesCopy := make([]netinfo.InterfaceInfo, len(s.interfaces))
	copy(ifacesCopy, s.interfaces)
	s.mu.Unlock()

	writeJSON(w, http.StatusOK, map[string]any{
		"lanUrl":     s.ActiveLANURL(),
		"displayUrl": s.ActiveDisplayURL(),
		"interfaces": ifacesCopy,
	})
}

func (s *Server) handleHostShutdown(w http.ResponseWriter, r *http.Request, _ *security.Session) {
	writeJSON(w, http.StatusOK, map[string]any{"status": "shutting_down"})
	if flusher, ok := w.(http.Flusher); ok {
		flusher.Flush()
	}
	if s.onShutdown != nil {
		go func() {
			time.Sleep(150 * time.Millisecond)
			s.onShutdown()
		}()
	}
}

func (s *Server) handleWebSocket(w http.ResponseWriter, r *http.Request, sess *security.Session) {
	// Allow Vite dev proxy origin on localhost during development, otherwise coder/websocket verifies same host.
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{
		OriginPatterns: []string{"localhost:*", "127.0.0.1:*"},
	})
	if err != nil {
		return
	}
	defer conn.CloseNow()

	pinEnabled, _ := s.auth.PINStatus()
	s.hub.Register(r.Context(), conn, sess.DeviceName, string(sess.Role), func(peers []ws.PeerInfo, clipboard []ws.ClipboardItem) any {
		return map[string]any{
			"files":            s.storage.List(),
			"removedFiles":     s.storage.RemovedList(),
			"activeTransfers":  s.storage.ActiveTransfers(),
			"clipboard":        clipboard,
			"canUndoClipboard": s.hub.CanUndoClipboard(),
			"peers":            peers,
			"pinRequired":      pinEnabled,
			"ephemeral":        s.storage.IsEphemeral(),
			"saveDir":          s.storage.DisplayDir(),
		}
	})
}

func (s *Server) interfacesCopy() []netinfo.InterfaceInfo {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]netinfo.InterfaceInfo, len(s.interfaces))
	copy(out, s.interfaces)
	return out
}

func writeJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}

func writeError(w http.ResponseWriter, status int, code, message string, retryAfter int) {
	writeJSON(w, status, map[string]any{
		"error": map[string]any{
			"code":              code,
			"message":           message,
			"retryAfterSeconds": retryAfter,
		},
	})
}

func asciiFallbackName(name string) string {
	var b strings.Builder
	for _, r := range name {
		if r >= 0x20 && r <= 0x7e && r != '"' && r != '\\' {
			b.WriteRune(r)
		} else {
			b.WriteByte('_')
		}
	}
	res := strings.TrimSpace(b.String())
	if res == "" {
		return "download"
	}
	return res
}

func parseDeviceLabel(ua string) string {
	lower := strings.ToLower(ua)
	device := "Device"
	switch {
	case strings.Contains(lower, "iphone"):
		device = "iPhone"
	case strings.Contains(lower, "ipad"):
		device = "iPad"
	case strings.Contains(lower, "android"):
		device = "Android"
	case strings.Contains(lower, "windows"):
		device = "Windows PC"
	case strings.Contains(lower, "macintosh") || strings.Contains(lower, "mac os x"):
		device = "Mac"
	case strings.Contains(lower, "linux"):
		device = "Linux PC"
	}

	browser := ""
	switch {
	case strings.Contains(lower, "edg/"):
		browser = "Edge"
	case strings.Contains(lower, "firefox/"):
		browser = "Firefox"
	case strings.Contains(lower, "chrome/") || strings.Contains(lower, "crios/"):
		browser = "Chrome"
	case strings.Contains(lower, "safari/"):
		browser = "Safari"
	}

	if browser != "" {
		return device + " · " + browser
	}
	return device
}
