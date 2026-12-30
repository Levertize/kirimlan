package ws

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
)

func TestClipboardLimitsAndURLDetection(t *testing.T) {
	hub := NewHub()

	if _, err := hub.AddClipboard("   ", "Laptop"); !errors.Is(err, ErrClipboardEmpty) {
		t.Fatalf("expected ErrClipboardEmpty, got %v", err)
	}

	oversized := strings.Repeat("a", MaxClipboardBytes+1)
	if _, err := hub.AddClipboard(oversized, "Laptop"); !errors.Is(err, ErrClipboardTooLong) {
		t.Fatalf("expected ErrClipboardTooLong, got %v", err)
	}

	urlItem, err := hub.AddClipboard("https://github.com/Levertize/kirimlan", "iPhone")
	if err != nil || !urlItem.IsURL {
		t.Fatalf("expected URL detection true, got item=%+v err=%v", urlItem, err)
	}

	plainItem, err := hub.AddClipboard("meet in room 4B", "Laptop")
	if err != nil || plainItem.IsURL {
		t.Fatalf("expected plain text IsURL=false, got item=%+v err=%v", plainItem, err)
	}

	// Push 55 items -> ring buffer retains newest 50 items.
	for i := 0; i < 55; i++ {
		if _, err := hub.AddClipboard(fmt.Sprintf("item-%d", i), "Laptop"); err != nil {
			t.Fatalf("AddClipboard %d: %v", i, err)
		}
	}
	clips := hub.Clipboard()
	if len(clips) != MaxClipboardItems {
		t.Fatalf("expected %d clipboard items, got %d", MaxClipboardItems, len(clips))
	}
	if clips[0].Text != "item-54" {
		t.Fatalf("expected newest item first, got %q", clips[0].Text)
	}

	if !hub.DeleteClipboard(clips[0].ID) {
		t.Fatalf("expected DeleteClipboard to succeed")
	}
	hub.ClearClipboard()
	if len(hub.Clipboard()) != 0 {
		t.Fatalf("expected empty clipboard after ClearClipboard")
	}
}

func TestClipboardUndoStack(t *testing.T) {
	hub := NewHub()

	if hub.CanUndoClipboard() {
		t.Fatalf("expected CanUndoClipboard=false initially")
	}
	if _, ok := hub.RestoreClipboard(); ok {
		t.Fatalf("expected RestoreClipboard=false on empty stack")
	}

	// Clearing an already empty clipboard should not push a snapshot.
	hub.ClearClipboard()
	if hub.CanUndoClipboard() {
		t.Fatalf("expected CanUndoClipboard=false after clearing empty clipboard")
	}

	a, _ := hub.AddClipboard("alpha", "Laptop")
	b, _ := hub.AddClipboard("beta", "Phone")
	c, _ := hub.AddClipboard("gamma", "Laptop")

	// Delete middle item -> restore.
	if !hub.DeleteClipboard(b.ID) {
		t.Fatalf("expected DeleteClipboard(b) to succeed")
	}
	if !hub.CanUndoClipboard() {
		t.Fatalf("expected CanUndoClipboard=true after delete")
	}
	if got := hub.Clipboard(); len(got) != 2 || got[0].ID != c.ID || got[1].ID != a.ID {
		t.Fatalf("unexpected clipboard after delete: %+v", got)
	}

	// Clear remaining items -> creates second undo snapshot.
	hub.ClearClipboard()
	if len(hub.Clipboard()) != 0 {
		t.Fatalf("expected empty clipboard after clear")
	}

	// Undo 1: restores post-delete state [c, a].
	restored, ok := hub.RestoreClipboard()
	if !ok || len(restored) != 2 || restored[0].ID != c.ID || restored[1].ID != a.ID {
		t.Fatalf("first undo mismatch: ok=%v restored=%+v", ok, restored)
	}
	if !hub.CanUndoClipboard() {
		t.Fatalf("expected one more undo snapshot remaining")
	}

	// Undo 2: restores original [c, b, a].
	restored, ok = hub.RestoreClipboard()
	if !ok || len(restored) != 3 || restored[0].ID != c.ID || restored[1].ID != b.ID || restored[2].ID != a.ID {
		t.Fatalf("second undo mismatch: ok=%v restored=%+v", ok, restored)
	}
	if hub.CanUndoClipboard() {
		t.Fatalf("expected CanUndoClipboard=false after exhausting stack")
	}

	// Verify stack cap of MaxClipboardUndo (10).
	for i := 0; i < 15; i++ {
		item, _ := hub.AddClipboard(fmt.Sprintf("step-%d", i), "Laptop")
		if !hub.DeleteClipboard(item.ID) {
			t.Fatalf("DeleteClipboard step-%d failed", i)
		}
	}
	undoCount := 0
	for {
		if _, ok := hub.RestoreClipboard(); !ok {
			break
		}
		undoCount++
	}
	if undoCount != MaxClipboardUndo {
		t.Fatalf("expected max %d undo snapshots, got %d", MaxClipboardUndo, undoCount)
	}
}

func TestClipboardUndoWebSocketEvents(t *testing.T) {
	hub := NewHub()
	item, _ := hub.AddClipboard("hello-ws", "Laptop")

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		conn, err := websocket.Accept(w, r, nil)
		if err != nil {
			return
		}
		defer conn.CloseNow()
		hub.Register(r.Context(), conn, "Phone", "client", func(peers []PeerInfo, clips []ClipboardItem) any {
			return map[string]any{
				"clipboard":        clips,
				"canUndoClipboard": hub.CanUndoClipboard(),
			}
		})
	}))
	defer ts.Close()

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	wsURL := "ws" + strings.TrimPrefix(ts.URL, "http")
	conn, _, err := websocket.Dial(ctx, wsURL, nil)
	if err != nil {
		t.Fatalf("dial ws: %v", err)
	}
	defer conn.CloseNow()

	readEvent := func() (string, map[string]any) {
		t.Helper()
		_, data, err := conn.Read(ctx)
		if err != nil {
			t.Fatalf("read ws: %v", err)
		}
		var env struct {
			Type    string         `json:"type"`
			Payload map[string]any `json:"payload"`
		}
		if err := json.Unmarshal(data, &env); err != nil {
			t.Fatalf("unmarshal envelope: %v", err)
		}
		return env.Type, env.Payload
	}

	// Initial session:state
	if typ, _ := readEvent(); typ != "session:state" {
		t.Fatalf("expected session:state, got %s", typ)
	}

	// Send clipboard:delete -> expect clipboard:removed with canUndo=true
	delMsg, _ := json.Marshal(map[string]any{
		"type":    "clipboard:delete",
		"payload": map[string]string{"id": item.ID},
	})
	if err := conn.Write(ctx, websocket.MessageText, delMsg); err != nil {
		t.Fatalf("write delete: %v", err)
	}
	typ, payload := readEvent()
	if typ != "clipboard:removed" || payload["id"] != item.ID || payload["canUndo"] != true {
		t.Fatalf("unexpected clipboard:removed event: type=%s payload=%+v", typ, payload)
	}

	// Send clipboard:restore -> expect clipboard:restored with restored items and canUndo=false
	restoreMsg, _ := json.Marshal(map[string]any{
		"type":    "clipboard:restore",
		"payload": map[string]any{},
	})
	if err := conn.Write(ctx, websocket.MessageText, restoreMsg); err != nil {
		t.Fatalf("write restore: %v", err)
	}
	typ, payload = readEvent()
	if typ != "clipboard:restored" || payload["canUndo"] != false {
		t.Fatalf("unexpected clipboard:restored event: type=%s payload=%+v", typ, payload)
	}
	items, _ := payload["items"].([]any)
	if len(items) != 1 {
		t.Fatalf("expected 1 restored clipboard item, got %+v", payload["items"])
	}
}
