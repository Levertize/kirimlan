package netinfo

import (
	"fmt"
	"net"
	"sort"
	"strings"
)

// InterfaceInfo describes a usable local network IPv4 interface.
type InterfaceInfo struct {
	Name   string `json:"name"`
	IP     string `json:"ip"`
	Score  int    `json:"-"`
	Active bool   `json:"active"`
}

// Candidate is an intermediate interface-IP pair used for deterministic ranking & tests.
type Candidate struct {
	Name  string
	IP    net.IP
	Flags net.Flags
}

var virtualPatterns = []string{
	"vethernet",
	"wsl",
	"docker",
	"hyper-v",
	"vmware",
	"virtualbox",
	"vbox",
	"utun",
	"wg",
	"wireguard",
	"tailscale",
	"zerotier",
	"loopback",
	"teredo",
	"isatap",
	"veth",
	"virbr",
	"br-",
	"hamachi",
	"nordlynx",
	"proton",
	"tap",
	"tun",
	"radmin",
	"default switch",
}

var preferredPhysicalPatterns = []string{
	"wi-fi",
	"wifi",
	"wlan",
	"wireless",
	"en0",
	"ethernet",
	"eth0",
	"local area connection",
}

// DetectInterfaces inspects OS network interfaces and returns ranked private IPv4 candidates.
func DetectInterfaces() ([]InterfaceInfo, error) {
	ifaces, err := net.Interfaces()
	if err != nil {
		return nil, fmt.Errorf("list network interfaces: %w", err)
	}

	var candidates []Candidate
	for _, iface := range ifaces {
		addrs, err := iface.Addrs()
		if err != nil {
			continue
		}
		for _, addr := range addrs {
			ip := extractIPv4(addr)
			if ip == nil {
				continue
			}
			candidates = append(candidates, Candidate{
				Name:  iface.Name,
				IP:    ip,
				Flags: iface.Flags,
			})
		}
	}

	ranked := RankInterfaces(candidates)
	if len(ranked) == 0 {
		// Fallback to loopback so the app can still be tested offline on a single machine.
		return []InterfaceInfo{
			{Name: "Loopback", IP: "127.0.0.1", Score: 0, Active: true},
		}, nil
	}
	return ranked, nil
}

// RankInterfaces filters and sorts candidate interfaces, prioritizing physical LAN adapters.
func RankInterfaces(candidates []Candidate) []InterfaceInfo {
	seen := make(map[string]struct{})
	var list []InterfaceInfo

	for _, c := range candidates {
		if c.Flags&net.FlagUp == 0 || c.Flags&net.FlagLoopback != 0 {
			continue
		}
		ip4 := c.IP.To4()
		if ip4 == nil || !isPrivateRFC1918(ip4) {
			continue
		}
		ipStr := ip4.String()
		if _, exists := seen[ipStr]; exists {
			continue
		}
		seen[ipStr] = struct{}{}

		score := scoreCandidate(c.Name, ip4)
		list = append(list, InterfaceInfo{
			Name:  c.Name,
			IP:    ipStr,
			Score: score,
		})
	}

	sort.SliceStable(list, func(i, j int) bool {
		if list[i].Score != list[j].Score {
			return list[i].Score > list[j].Score
		}
		return list[i].Name < list[j].Name
	})

	// If at least one non-virtual interface exists, keep virtual ones out of the default list
	// unless all interfaces look virtual.
	var physical []InterfaceInfo
	for _, item := range list {
		if item.Score > 0 {
			physical = append(physical, item)
		}
	}
	if len(physical) > 0 {
		list = physical
	}

	if len(list) > 0 {
		list[0].Active = true
	}
	return list
}

func scoreCandidate(name string, ip4 net.IP) int {
	lower := strings.ToLower(name)
	for _, pat := range virtualPatterns {
		if strings.Contains(lower, pat) {
			return -100
		}
	}

	score := 10
	for i, pat := range preferredPhysicalPatterns {
		if strings.Contains(lower, pat) {
			// Earlier patterns (Wi-Fi) get slightly higher weight than generic Ethernet
			score += 50 - i
			break
		}
	}

	// Subnet priority: 192.168.x.x > 10.x.x.x > 172.16-31.x.x
	switch {
	case ip4[0] == 192 && ip4[1] == 168:
		score += 30
	case ip4[0] == 10:
		score += 20
	case ip4[0] == 172 && ip4[1] >= 16 && ip4[1] <= 31:
		score += 10
	}
	return score
}

func isPrivateRFC1918(ip4 net.IP) bool {
	if ip4[0] == 10 {
		return true
	}
	if ip4[0] == 192 && ip4[1] == 168 {
		return true
	}
	if ip4[0] == 172 && ip4[1] >= 16 && ip4[1] <= 31 {
		return true
	}
	return false
}

func extractIPv4(addr net.Addr) net.IP {
	switch v := addr.(type) {
	case *net.IPNet:
		return v.IP.To4()
	case *net.IPAddr:
		return v.IP.To4()
	default:
		return nil
	}
}
