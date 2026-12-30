package security

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"fmt"
	"math/big"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

const SessionCookieName = "kirimlan_session"

type Role string

const (
	RoleHost   Role = "host"
	RoleClient Role = "client"
)

type Session struct {
	ID         string
	Role       Role
	DeviceName string
	ClientIP   string
	CreatedAt  time.Time
}

var (
	ErrInvalidToken = errors.New("invalid pairing token")
	ErrPINRequired  = errors.New("pin required")
	ErrInvalidPIN   = errors.New("invalid pin")
	ErrRateLimited  = errors.New("too many failed attempts")
	ErrInvalidPINFormat = errors.New("pin must be exactly 4 digits")
)

// AuthManager coordinates pairing tokens, optional 4-digit PINs, session cookies, and rate limiting.
type AuthManager struct {
	mu           sync.RWMutex
	pairToken    string
	hostToken    string
	pinEnabled   bool
	pinCode      string
	sessions     map[string]*Session
	rateLimiter  *RateLimiter
}

func NewAuthManager(pinEnabled bool, customPIN string) (*AuthManager, error) {
	pairToken, err := generateRandomToken(32)
	if err != nil {
		return nil, err
	}
	hostToken, err := generateRandomToken(32)
	if err != nil {
		return nil, err
	}

	am := &AuthManager{
		pairToken:   pairToken,
		hostToken:   hostToken,
		sessions:    make(map[string]*Session),
		rateLimiter: NewRateLimiter(5, 5*time.Minute, 60*time.Second),
	}

	if pinEnabled {
		if _, err := am.SetPIN(true, customPIN); err != nil {
			return nil, err
		}
	}
	return am, nil
}

func (a *AuthManager) PairToken() string {
	a.mu.RLock()
	defer a.mu.RUnlock()
	return a.pairToken
}

func (a *AuthManager) HostToken() string {
	a.mu.RLock()
	defer a.mu.RUnlock()
	return a.hostToken
}

func (a *AuthManager) PINStatus() (enabled bool, code string) {
	a.mu.RLock()
	defer a.mu.RUnlock()
	return a.pinEnabled, a.pinCode
}

// SetPIN toggles or regenerates the 4-digit PIN without invalidating already-paired sessions.
func (a *AuthManager) SetPIN(enabled bool, customPIN string) (string, error) {
	a.mu.Lock()
	defer a.mu.Unlock()

	if !enabled {
		a.pinEnabled = false
		return "", nil
	}

	code := strings.TrimSpace(customPIN)
	if code == "" {
		generated, err := generate4DigitPIN()
		if err != nil {
			return "", err
		}
		code = generated
	} else if !isFourDigits(code) {
		return "", ErrInvalidPINFormat
	}

	a.pinEnabled = true
	a.pinCode = code
	return code, nil
}

// Pair validates pairing credentials and issues a new session.
// Host tokens are accepted strictly from loopback addresses.
func (a *AuthManager) Pair(clientIP, token, pin, deviceName string) (*Session, time.Duration, error) {
	if blocked, retryAfter := a.rateLimiter.Check(clientIP); blocked {
		return nil, retryAfter, ErrRateLimited
	}

	a.mu.RLock()
	hostTok := a.hostToken
	pairTok := a.pairToken
	pinOn := a.pinEnabled
	pinExpected := a.pinCode
	a.mu.RUnlock()

	if token != "" && constantTimeEquals(token, hostTok) && IsLoopbackIP(clientIP) {
		a.rateLimiter.Reset(clientIP)
		return a.createSession(RoleHost, normalizeDeviceName(deviceName, "This Laptop (Host)"), clientIP)
	}

	if token == "" || !constantTimeEquals(token, pairTok) {
		retryAfter := a.rateLimiter.RecordFailure(clientIP)
		if retryAfter > 0 {
			return nil, retryAfter, ErrRateLimited
		}
		return nil, 0, ErrInvalidToken
	}

	if pinOn {
		if strings.TrimSpace(pin) == "" {
			return nil, 0, ErrPINRequired
		}
		if !constantTimeEquals(strings.TrimSpace(pin), pinExpected) {
			retryAfter := a.rateLimiter.RecordFailure(clientIP)
			if retryAfter > 0 {
				return nil, retryAfter, ErrRateLimited
			}
			return nil, 0, ErrInvalidPIN
		}
	}

	a.rateLimiter.Reset(clientIP)
	return a.createSession(RoleClient, normalizeDeviceName(deviceName, "LAN Device"), clientIP)
}

func (a *AuthManager) createSession(role Role, deviceName, clientIP string) (*Session, time.Duration, error) {
	id, err := generateRandomToken(32)
	if err != nil {
		return nil, 0, err
	}
	sess := &Session{
		ID:         id,
		Role:       role,
		DeviceName: deviceName,
		ClientIP:   clientIP,
		CreatedAt:  time.Now().UTC(),
	}
	a.mu.Lock()
	a.sessions[id] = sess
	a.mu.Unlock()
	return sess, 0, nil
}

// GetSessionFromRequest reads and validates the HttpOnly session cookie.
func (a *AuthManager) GetSessionFromRequest(r *http.Request) (*Session, bool) {
	cookie, err := r.Cookie(SessionCookieName)
	if err != nil || cookie.Value == "" {
		return nil, false
	}
	a.mu.RLock()
	sess, ok := a.sessions[cookie.Value]
	a.mu.RUnlock()
	return sess, ok
}

// WriteSessionCookie attaches the HttpOnly session cookie to the HTTP response.
func WriteSessionCookie(w http.ResponseWriter, sessionID string) {
	http.SetCookie(w, &http.Cookie{
		Name:     SessionCookieName,
		Value:    sessionID,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
}

// Destroy clears all in-memory tokens, PINs, and sessions during auto-destruct shutdown.
func (a *AuthManager) Destroy() {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.pairToken = ""
	a.hostToken = ""
	a.pinCode = ""
	a.pinEnabled = false
	clear(a.sessions)
}

// ClientIPFromRequest extracts the remote IP without port.
func ClientIPFromRequest(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

// IsLoopbackIP reports whether ipStr is a loopback address (127.0.0.0/8 or ::1).
func IsLoopbackIP(ipStr string) bool {
	ip := net.ParseIP(strings.TrimSpace(ipStr))
	return ip != nil && ip.IsLoopback()
}

func constantTimeEquals(a, b string) bool {
	if len(a) != len(b) {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

func generateRandomToken(numBytes int) (string, error) {
	buf := make([]byte, numBytes)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("generate random token: %w", err)
	}
	return base64.RawURLEncoding.EncodeToString(buf), nil
}

func generate4DigitPIN() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(10000))
	if err != nil {
		return "", fmt.Errorf("generate pin: %w", err)
	}
	return fmt.Sprintf("%04d", n.Int64()), nil
}

func isFourDigits(s string) bool {
	if len(s) != 4 {
		return false
	}
	for i := 0; i < 4; i++ {
		if s[i] < '0' || s[i] > '9' {
			return false
		}
	}
	return true
}

func normalizeDeviceName(name, fallback string) string {
	trimmed := strings.TrimSpace(name)
	if trimmed == "" {
		return fallback
	}
	if len(trimmed) > 64 {
		return trimmed[:64]
	}
	return trimmed
}
