package netinfo

import (
	"net"
	"testing"
)

func TestRankInterfacesFiltersVirtualAndPrioritizesWiFi(t *testing.T) {
	up := net.FlagUp | net.FlagBroadcast

	candidates := []Candidate{
		{Name: "vEthernet (WSL (Hyper-V firewall))", IP: net.ParseIP("172.24.16.1"), Flags: up},
		{Name: "DockerNAT", IP: net.ParseIP("10.0.75.1"), Flags: up},
		{Name: "Tailscale", IP: net.ParseIP("100.80.12.5"), Flags: up},
		{Name: "Loopback Pseudo-Interface 1", IP: net.ParseIP("127.0.0.1"), Flags: net.FlagUp | net.FlagLoopback},
		{Name: "Ethernet", IP: net.ParseIP("10.0.0.15"), Flags: up},
		{Name: "Wi-Fi", IP: net.ParseIP("192.168.1.24"), Flags: up},
		{Name: "Offline Adapter", IP: net.ParseIP("192.168.1.99"), Flags: 0},
	}

	got := RankInterfaces(candidates)
	if len(got) != 2 {
		t.Fatalf("expected 2 physical LAN interfaces, got %d: %+v", len(got), got)
	}
	if got[0].Name != "Wi-Fi" || got[0].IP != "192.168.1.24" || !got[0].Active {
		t.Fatalf("expected Wi-Fi 192.168.1.24 active first, got %+v", got[0])
	}
	if got[1].Name != "Ethernet" || got[1].Active {
		t.Fatalf("expected Ethernet second and inactive, got %+v", got[1])
	}
}

func TestRankInterfacesFallsBackWhenOnlyVirtualExist(t *testing.T) {
	up := net.FlagUp | net.FlagBroadcast
	candidates := []Candidate{
		{Name: "vEthernet (Default Switch)", IP: net.ParseIP("172.28.0.1"), Flags: up},
	}

	got := RankInterfaces(candidates)
	if len(got) != 1 || got[0].IP != "172.28.0.1" || !got[0].Active {
		t.Fatalf("expected fallback to single virtual interface, got %+v", got)
	}
}
