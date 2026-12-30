package security

import (
	"sync"
	"time"
)

type rateEntry struct {
	failures     int
	windowStart  time.Time
	blockedUntil time.Time
}

// RateLimiter tracks consecutive authentication failures per client IP.
type RateLimiter struct {
	mu          sync.Mutex
	maxFailures int
	window      time.Duration
	cooldown    time.Duration
	nowFunc     func() time.Time
	entries     map[string]*rateEntry
}

func NewRateLimiter(maxFailures int, window, cooldown time.Duration) *RateLimiter {
	return &RateLimiter{
		maxFailures: maxFailures,
		window:      window,
		cooldown:    cooldown,
		nowFunc:     time.Now,
		entries:     make(map[string]*rateEntry),
	}
}

// Check returns whether the IP is currently blocked and the remaining cooldown duration.
func (rl *RateLimiter) Check(ip string) (bool, time.Duration) {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	entry, ok := rl.entries[ip]
	if !ok {
		return false, 0
	}
	now := rl.nowFunc()
	if now.Before(entry.blockedUntil) {
		return true, entry.blockedUntil.Sub(now)
	}
	return false, 0
}

// RecordFailure increments failure count and returns cooldown > 0 if the IP just hit the threshold.
func (rl *RateLimiter) RecordFailure(ip string) time.Duration {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	now := rl.nowFunc()
	entry, ok := rl.entries[ip]
	if !ok || now.Sub(entry.windowStart) > rl.window || !entry.blockedUntil.IsZero() && now.After(entry.blockedUntil) {
		entry = &rateEntry{windowStart: now}
		rl.entries[ip] = entry
	}

	entry.failures++
	if entry.failures >= rl.maxFailures {
		entry.blockedUntil = now.Add(rl.cooldown)
		return rl.cooldown
	}
	return 0
}

// Reset clears failure tracking for an IP after a successful pairing.
func (rl *RateLimiter) Reset(ip string) {
	rl.mu.Lock()
	defer rl.mu.Unlock()
	delete(rl.entries, ip)
}
