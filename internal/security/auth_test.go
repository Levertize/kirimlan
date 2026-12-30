package security

import (
	"errors"
	"testing"
	"time"
)

func TestHostTokenRestrictedToLoopback(t *testing.T) {
	am, err := NewAuthManager(false, "")
	if err != nil {
		t.Fatalf("NewAuthManager: %v", err)
	}

	if _, _, err := am.Pair("192.168.1.50", am.HostToken(), "", "Remote"); !errors.Is(err, ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken for remote host token attempt, got %v", err)
	}

	sess, _, err := am.Pair("127.0.0.1", am.HostToken(), "", "Laptop")
	if err != nil {
		t.Fatalf("expected loopback host pair success, got %v", err)
	}
	if sess.Role != RoleHost {
		t.Fatalf("expected host role, got %s", sess.Role)
	}
}

func TestPINAndRateLimitCooldown(t *testing.T) {
	am, err := NewAuthManager(true, "4829")
	if err != nil {
		t.Fatalf("NewAuthManager: %v", err)
	}

	// Pair missing PIN should request PIN without tripping invalid PIN immediately.
	if _, _, err := am.Pair("192.168.1.12", am.PairToken(), "", "iPhone"); !errors.Is(err, ErrPINRequired) {
		t.Fatalf("expected ErrPINRequired, got %v", err)
	}

	// 4 wrong PINs return ErrInvalidPIN; 5th trips ErrRateLimited with 60s cooldown.
	for i := 0; i < 4; i++ {
		if _, _, err := am.Pair("192.168.1.12", am.PairToken(), "0000", "iPhone"); !errors.Is(err, ErrInvalidPIN) {
			t.Fatalf("attempt %d: expected ErrInvalidPIN, got %v", i+1, err)
		}
	}
	_, retryAfter, err := am.Pair("192.168.1.12", am.PairToken(), "0000", "iPhone")
	if !errors.Is(err, ErrRateLimited) || retryAfter < 59*time.Second {
		t.Fatalf("expected ErrRateLimited with ~60s cooldown, got err=%v retry=%v", err, retryAfter)
	}

	// Another IP with the right PIN succeeds immediately.
	sess, _, err := am.Pair("192.168.1.13", am.PairToken(), "4829", "Android")
	if err != nil || sess.Role != RoleClient {
		t.Fatalf("expected valid client session, got sess=%+v err=%v", sess, err)
	}

	// Enabling a new PIN mid-session keeps existing session valid.
	newPIN, err := am.SetPIN(true, "9911")
	if err != nil || newPIN != "9911" {
		t.Fatalf("expected new PIN 9911, got %q err=%v", newPIN, err)
	}
	if _, ok := am.sessions[sess.ID]; !ok {
		t.Fatalf("expected existing paired session to remain valid after PIN change")
	}

	// Destroy clears everything.
	am.Destroy()
	if am.PairToken() != "" || len(am.sessions) != 0 {
		t.Fatalf("expected Destroy to wipe tokens and sessions")
	}
}
