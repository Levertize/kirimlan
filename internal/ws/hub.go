package ws

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/coder/websocket"
)

const (
	MaxClipboardItems = 50
	MaxClipboardBytes = 64 * 1024 // 64 KB per item
	MaxClipboardUndo  = 10
)

var (
	ErrClipboardEmpty   = errors.New("clipboard text cannot be empty")
	ErrClipboardTooLong = errors.New("clipboard text exceeds 64 KB limit")
)

type Envelope struct {
	Type      string    `json:"type"`
	Payload   any       `json:"payload,omitempty"`
	Timestamp time.Time `json:"timestamp"`
}

type IncomingMessage struct {
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
}

type ClipboardItem struct {
	ID          string    `json:"id"`
	Text        string    `json:"text"`
	IsURL       bool      `json:"isUrl"`
	SenderLabel string    `json:"senderLabel"`
	CreatedAt   time.Time `json:"createdAt"`
}

type PeerInfo struct {
	ID          string    `json:"id"`
	Label       string    `json:"label"`
	Role        string    `json:"role"`
	ConnectedAt time.Time `json:"connectedAt"`
}

type clientConn struct {
	peer   PeerInfo
	conn   *websocket.Conn
	send   chan []byte
	cancel context.CancelFunc
}

// Hub manages connected WebSocket clients, peer presence, and in-memory shared clipboard history.
type Hub struct {
	mu            sync.RWMutex
	clients       map[string]*clientConn
	clipboard     []ClipboardItem
	clipboardUndo [][]ClipboardItem
	closed        bool
}

func NewHub() *Hub {
	return &Hub{
		clients:   make(map[string]*clientConn),
		clipboard: make([]ClipboardItem, 0, 16),
	}
}

// Register attaches a newly upgraded WebSocket connection and runs read/write/heartbeat loops until closed.
func (h *Hub) Register(ctx context.Context, conn *websocket.Conn, label, role string, initialState func(peers []PeerInfo, clipboard []ClipboardItem) any) {
	connCtx, cancel := context.WithCancel(ctx)
	peer := PeerInfo{
		ID:          randomHex(6),
		Label:       label,
		Role:        role,
		ConnectedAt: time.Now().UTC(),
	}
	client := &clientConn{
		peer:   peer,
		conn:   conn,
		send:   make(chan []byte, 64),
		cancel: cancel,
	}

	h.mu.Lock()
	if h.closed {
		h.mu.Unlock()
		cancel()
		_ = conn.Close(websocket.StatusGoingAway, "session closed")
		return
	}
	h.clients[peer.ID] = client
	peers := h.peersLocked()
	clips := h.clipboardLocked()
	h.mu.Unlock()

	conn.SetReadLimit(MaxClipboardBytes + 8192)

	// Send initial snapshot directly to the joining client.
	if initialState != nil {
		if raw, err := marshalEnvelope("session:state", initialState(peers, clips)); err == nil {
			select {
			case client.send <- raw:
			default:
			}
		}
	}

	// Notify everyone else of the new peer.
	h.broadcastExcept(peer.ID, "peer:joined", peer)

	doneWrite := make(chan struct{})
	go func() {
		defer close(doneWrite)
		h.writeLoop(connCtx, client)
	}()

	h.readLoop(connCtx, client)
	cancel()
	<-doneWrite

	h.mu.Lock()
	delete(h.clients, peer.ID)
	wasClosed := h.closed
	h.mu.Unlock()

	if !wasClosed {
		h.Broadcast("peer:left", map[string]string{"id": peer.ID})
	}
}

func (h *Hub) writeLoop(ctx context.Context, c *clientConn) {
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case msg, ok := <-c.send:
			if !ok {
				return
			}
			wctx, cancel := context.WithTimeout(ctx, 10*time.Second)
			err := c.conn.Write(wctx, websocket.MessageText, msg)
			cancel()
			if err != nil {
				return
			}
		case <-ticker.C:
			pctx, cancel := context.WithTimeout(ctx, 5*time.Second)
			err := c.conn.Ping(pctx)
			cancel()
			if err != nil {
				return
			}
		}
	}
}

func (h *Hub) readLoop(ctx context.Context, c *clientConn) {
	for {
		_, data, err := c.conn.Read(ctx)
		if err != nil {
			return
		}
		var msg IncomingMessage
		if err := json.Unmarshal(data, &msg); err != nil {
			continue
		}

		switch msg.Type {
		case "clipboard:push":
			var p struct {
				Text string `json:"text"`
			}
			if err := json.Unmarshal(msg.Payload, &p); err != nil {
				continue
			}
			if item, err := h.AddClipboard(p.Text, c.peer.Label); err == nil {
				h.Broadcast("clipboard:new", item)
			}
		case "clipboard:delete":
			var p struct {
				ID string `json:"id"`
			}
			if err := json.Unmarshal(msg.Payload, &p); err != nil || p.ID == "" {
				continue
			}
			if h.DeleteClipboard(p.ID) {
				h.Broadcast("clipboard:removed", map[string]any{
					"id":      p.ID,
					"canUndo": h.CanUndoClipboard(),
				})
			}
		case "clipboard:clear":
			h.ClearClipboard()
			h.Broadcast("clipboard:cleared", map[string]any{
				"canUndo": h.CanUndoClipboard(),
			})
		case "clipboard:restore":
			if restored, ok := h.RestoreClipboard(); ok {
				h.Broadcast("clipboard:restored", map[string]any{
					"items":   restored,
					"canUndo": h.CanUndoClipboard(),
				})
			}
		}
	}
}

// AddClipboard validates and prepends a clipboard item (newest first), enforcing 50-item FIFO & 64 KB limits.
func (h *Hub) AddClipboard(text, senderLabel string) (ClipboardItem, error) {
	trimmed := strings.TrimSpace(text)
	if trimmed == "" {
		return ClipboardItem{}, ErrClipboardEmpty
	}
	if len(trimmed) > MaxClipboardBytes {
		return ClipboardItem{}, ErrClipboardTooLong
	}

	item := ClipboardItem{
		ID:          randomHex(6),
		Text:        trimmed,
		IsURL:       isHTTPURL(trimmed),
		SenderLabel: senderLabel,
		CreatedAt:   time.Now().UTC(),
	}

	h.mu.Lock()
	h.clipboard = append([]ClipboardItem{item}, h.clipboard...)
	if len(h.clipboard) > MaxClipboardItems {
		h.clipboard = h.clipboard[:MaxClipboardItems]
	}
	h.mu.Unlock()
	return item, nil
}

func (h *Hub) DeleteClipboard(id string) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	for i, item := range h.clipboard {
		if item.ID == id {
			h.pushClipboardUndoLocked()
			next := make([]ClipboardItem, 0, len(h.clipboard)-1)
			next = append(next, h.clipboard[:i]...)
			next = append(next, h.clipboard[i+1:]...)
			h.clipboard = next
			return true
		}
	}
	return false
}

func (h *Hub) ClearClipboard() {
	h.mu.Lock()
	defer h.mu.Unlock()
	if len(h.clipboard) == 0 {
		return
	}
	h.pushClipboardUndoLocked()
	h.clipboard = make([]ClipboardItem, 0)
}

func (h *Hub) RestoreClipboard() ([]ClipboardItem, bool) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if len(h.clipboardUndo) == 0 {
		return nil, false
	}
	lastIdx := len(h.clipboardUndo) - 1
	prev := h.clipboardUndo[lastIdx]
	h.clipboardUndo = h.clipboardUndo[:lastIdx]

	h.clipboard = make([]ClipboardItem, len(prev))
	copy(h.clipboard, prev)
	return h.clipboardLocked(), true
}

func (h *Hub) CanUndoClipboard() bool {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return len(h.clipboardUndo) > 0
}

func (h *Hub) pushClipboardUndoLocked() {
	snap := make([]ClipboardItem, len(h.clipboard))
	copy(snap, h.clipboard)
	h.clipboardUndo = append(h.clipboardUndo, snap)
	if len(h.clipboardUndo) > MaxClipboardUndo {
		h.clipboardUndo = h.clipboardUndo[len(h.clipboardUndo)-MaxClipboardUndo:]
	}
}

func (h *Hub) Clipboard() []ClipboardItem {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return h.clipboardLocked()
}

func (h *Hub) Peers() []PeerInfo {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return h.peersLocked()
}

func (h *Hub) Broadcast(eventType string, payload any) {
	h.broadcastExcept("", eventType, payload)
}

func (h *Hub) broadcastExcept(excludeID, eventType string, payload any) {
	raw, err := marshalEnvelope(eventType, payload)
	if err != nil {
		return
	}
	h.mu.RLock()
	for id, client := range h.clients {
		if id == excludeID {
			continue
		}
		select {
		case client.send <- raw:
		default:
			// Slow consumer: drop non-critical frame rather than blocking the hub.
		}
	}
	h.mu.RUnlock()
}

// CloseAll notifies every client that the session ended and tears down all active WebSocket connections.
func (h *Hub) CloseAll(reason string) {
	raw, _ := marshalEnvelope("session:closed", map[string]string{"reason": reason})

	h.mu.Lock()
	h.closed = true
	clients := make([]*clientConn, 0, len(h.clients))
	for _, c := range h.clients {
		clients = append(clients, c)
	}
	clear(h.clients)
	h.clipboard = nil
	h.clipboardUndo = nil
	h.mu.Unlock()

	for _, c := range clients {
		wctx, cancel := context.WithTimeout(context.Background(), 500*time.Millisecond)
		_ = c.conn.Write(wctx, websocket.MessageText, raw)
		cancel()
		_ = c.conn.Close(websocket.StatusGoingAway, reason)
		c.cancel()
	}
}

func (h *Hub) peersLocked() []PeerInfo {
	out := make([]PeerInfo, 0, len(h.clients))
	for _, c := range h.clients {
		out = append(out, c.peer)
	}
	return out
}

func (h *Hub) clipboardLocked() []ClipboardItem {
	out := make([]ClipboardItem, len(h.clipboard))
	copy(out, h.clipboard)
	return out
}

func marshalEnvelope(eventType string, payload any) ([]byte, error) {
	return json.Marshal(Envelope{
		Type:      eventType,
		Payload:   payload,
		Timestamp: time.Now().UTC(),
	})
}

func isHTTPURL(s string) bool {
	if strings.ContainsAny(s, " \t\r\n") {
		return false
	}
	u, err := url.Parse(s)
	if err != nil {
		return false
	}
	return (u.Scheme == "http" || u.Scheme == "https") && u.Host != ""
}

func randomHex(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
