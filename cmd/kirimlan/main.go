package main

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/Levertize/kirimlan/internal/netinfo"
	"github.com/Levertize/kirimlan/internal/qr"
	"github.com/Levertize/kirimlan/internal/security"
	"github.com/Levertize/kirimlan/internal/server"
	"github.com/Levertize/kirimlan/internal/storage"
	"github.com/Levertize/kirimlan/internal/ws"
)

var version = "0.1.0-dev"

type cliOptions struct {
	command    string // "" or "send" or "version"
	sendFiles  []string
	pinEnabled bool
	customPIN  string
	port       int
	dir        string
	ipOverride string
	ephemeral  bool
	noOpen     bool
	maxSize    int64
}

func main() {
	opts, err := parseArgs(os.Args[1:])
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n\n", err)
		printUsage()
		os.Exit(2)
	}

	if opts.command == "version" {
		fmt.Printf("kirimlan %s (%s/%s)\n", version, runtime.GOOS, runtime.GOARCH)
		return
	}

	if err := run(opts); err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
		os.Exit(1)
	}
}

func run(opts cliOptions) error {
	ifaces, err := netinfo.DetectInterfaces()
	if err != nil {
		return err
	}

	if opts.ipOverride != "" {
		matched := false
		for i := range ifaces {
			ifaces[i].Active = ifaces[i].IP == opts.ipOverride
			if ifaces[i].Active {
				matched = true
			}
		}
		if !matched {
			for i := range ifaces {
				ifaces[i].Active = false
			}
			ifaces = append([]netinfo.InterfaceInfo{
				{Name: "Manual", IP: opts.ipOverride, Active: true},
			}, ifaces...)
		}
	}

	authMgr, err := security.NewAuthManager(opts.pinEnabled, opts.customPIN)
	if err != nil {
		return err
	}

	storeMgr, err := storage.NewManager(opts.dir, opts.ephemeral, opts.maxSize)
	if err != nil {
		return err
	}

	for _, filePath := range opts.sendFiles {
		if _, err := storeMgr.AddSharedFile(filePath, "This Laptop (Host)"); err != nil {
			storeMgr.Cleanup()
			return fmt.Errorf("share %q: %w", filePath, err)
		}
	}

	hub := ws.NewHub()

	shutdownCh := make(chan string, 1)
	triggerShutdown := func(reason string) {
		select {
		case shutdownCh <- reason:
		default:
		}
	}

	srv := server.New(server.Config{
		Port:       opts.port,
		Interfaces: ifaces,
		Auth:       authMgr,
		Storage:    storeMgr,
		Hub:        hub,
		OnShutdown: func() {
			triggerShutdown("Session ended by host.")
		},
	})

	addr := fmt.Sprintf("0.0.0.0:%d", opts.port)
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		storeMgr.Cleanup()
		return fmt.Errorf("listen on %s: %w", addr, err)
	}
	actualPort := ln.Addr().(*net.TCPAddr).Port
	srv.SetPort(actualPort)

	httpSrv := &http.Server{
		Handler:           srv.Handler(),
		ReadHeaderTimeout: 15 * time.Second,
	}

	printBanner(srv, authMgr, storeMgr, opts.sendFiles)

	errCh := make(chan error, 1)
	go func() {
		if err := httpSrv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
	}()

	if !opts.noOpen {
		go func() {
			time.Sleep(250 * time.Millisecond)
			_ = openBrowser(srv.HostURL())
		}()
	}

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)

	var shutdownReason string
	select {
	case err := <-errCh:
		srv.BeginShutdown("Server stopped due to error.")
		return err
	case <-sigCh:
		shutdownReason = "Server closed from terminal."
	case shutdownReason = <-shutdownCh:
	}

	fmt.Printf("\nShutting down KirimLAN (%s)...\n", shutdownReason)
	srv.BeginShutdown(shutdownReason)

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	_ = httpSrv.Shutdown(ctx)

	fmt.Println("Session destroyed cleanly. Tokens, PIN, and incomplete transfers wiped.")
	return nil
}

func printBanner(srv *server.Server, auth *security.AuthManager, store *storage.Manager, sharedFiles []string) {
	lanURL := srv.ActiveLANURL()
	pinOn, pinCode := auth.PINStatus()

	fmt.Println()
	fmt.Println("  KirimLAN " + version + "  (Local Wi-Fi / Offline Only)")
	fmt.Println("  -------------------------------------------------------")
	fmt.Printf("  Host UI   : %s\n", srv.HostURL())
	fmt.Printf("  Phone URL : %s\n", srv.ActiveDisplayURL())
	if pinOn {
		fmt.Printf("  4-Digit PIN: %s  (required for new devices)\n", pinCode)
	}
	if store.IsEphemeral() {
		fmt.Println("  Storage   : Ephemeral mode (received files auto-delete on exit)")
	} else {
		fmt.Printf("  Save Dir  : %s\n", store.TargetDir())
	}
	if len(sharedFiles) > 0 {
		fmt.Printf("  Shared    : %d file(s) ready to download\n", len(sharedFiles))
	}
	fmt.Println()

	if rendered, err := qr.RenderTerminal(lanURL); err == nil {
		for _, line := range strings.Split(strings.TrimRight(rendered, "\n"), "\n") {
			fmt.Println("  " + line)
		}
		fmt.Println()
	}

	fmt.Println("  Scan the QR code with your phone camera (same Wi-Fi/hotspot).")
	fmt.Println("  Press Ctrl+C or click End Session to wipe this session and exit.")
	fmt.Println()
}

func parseArgs(args []string) (cliOptions, error) {
	opts := cliOptions{
		dir: "./kirimlan-received",
	}

	i := 0
	if len(args) > 0 && !strings.HasPrefix(args[0], "-") {
		switch args[0] {
		case "send":
			opts.command = "send"
			i = 1
		case "version", "--version", "-v":
			opts.command = "version"
			return opts, nil
		case "help":
			printUsage()
			os.Exit(0)
		default:
			return opts, fmt.Errorf("unknown command %q", args[0])
		}
	}

	for i < len(args) {
		arg := args[i]
		switch {
		case arg == "-h" || arg == "--help":
			printUsage()
			os.Exit(0)
		case arg == "--version" || arg == "-v":
			opts.command = "version"
			return opts, nil
		case arg == "--ephemeral":
			opts.ephemeral = true
		case arg == "--no-open":
			opts.noOpen = true
		case arg == "--pin":
			opts.pinEnabled = true
			// Consume optional next 4-digit argument if provided.
			if i+1 < len(args) && isFourDigitsArg(args[i+1]) {
				opts.customPIN = args[i+1]
				i++
			}
		case strings.HasPrefix(arg, "--pin="):
			opts.pinEnabled = true
			opts.customPIN = strings.TrimPrefix(arg, "--pin=")
		case arg == "--port" || arg == "-p":
			if i+1 >= len(args) {
				return opts, errors.New("--port requires a port number")
			}
			i++
			p, err := strconv.Atoi(args[i])
			if err != nil || p < 0 || p > 65535 {
				return opts, fmt.Errorf("invalid port %q", args[i])
			}
			opts.port = p
		case strings.HasPrefix(arg, "--port="):
			val := strings.TrimPrefix(arg, "--port=")
			p, err := strconv.Atoi(val)
			if err != nil || p < 0 || p > 65535 {
				return opts, fmt.Errorf("invalid port %q", val)
			}
			opts.port = p
		case arg == "--dir" || arg == "-d":
			if i+1 >= len(args) {
				return opts, errors.New("--dir requires a folder path")
			}
			i++
			opts.dir = args[i]
		case strings.HasPrefix(arg, "--dir="):
			opts.dir = strings.TrimPrefix(arg, "--dir=")
		case arg == "--ip":
			if i+1 >= len(args) {
				return opts, errors.New("--ip requires an IPv4 address")
			}
			i++
			if net.ParseIP(args[i]) == nil {
				return opts, fmt.Errorf("invalid IP address %q", args[i])
			}
			opts.ipOverride = args[i]
		case strings.HasPrefix(arg, "--ip="):
			val := strings.TrimPrefix(arg, "--ip=")
			if net.ParseIP(val) == nil {
				return opts, fmt.Errorf("invalid IP address %q", val)
			}
			opts.ipOverride = val
		case arg == "--max-size":
			if i+1 >= len(args) {
				return opts, errors.New("--max-size requires a size like 500MB or 2GB")
			}
			i++
			bytesVal, err := parseByteSize(args[i])
			if err != nil {
				return opts, err
			}
			opts.maxSize = bytesVal
		case strings.HasPrefix(arg, "--max-size="):
			bytesVal, err := parseByteSize(strings.TrimPrefix(arg, "--max-size="))
			if err != nil {
				return opts, err
			}
			opts.maxSize = bytesVal
		case strings.HasPrefix(arg, "-"):
			return opts, fmt.Errorf("unknown flag %q", arg)
		default:
			if opts.command == "send" {
				opts.sendFiles = append(opts.sendFiles, arg)
			} else {
				return opts, fmt.Errorf("unexpected argument %q (use 'kirimlan send <file>' to share files)", arg)
			}
		}
		i++
	}

	if opts.command == "send" && len(opts.sendFiles) == 0 {
		return opts, errors.New("'kirimlan send' requires at least one file path")
	}
	return opts, nil
}

func isFourDigitsArg(s string) bool {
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

func parseByteSize(raw string) (int64, error) {
	s := strings.ToUpper(strings.TrimSpace(raw))
	mult := int64(1)
	switch {
	case strings.HasSuffix(s, "GB"):
		mult = 1024 * 1024 * 1024
		s = strings.TrimSuffix(s, "GB")
	case strings.HasSuffix(s, "G"):
		mult = 1024 * 1024 * 1024
		s = strings.TrimSuffix(s, "G")
	case strings.HasSuffix(s, "MB"):
		mult = 1024 * 1024
		s = strings.TrimSuffix(s, "MB")
	case strings.HasSuffix(s, "M"):
		mult = 1024 * 1024
		s = strings.TrimSuffix(s, "M")
	case strings.HasSuffix(s, "KB"):
		mult = 1024
		s = strings.TrimSuffix(s, "KB")
	case strings.HasSuffix(s, "K"):
		mult = 1024
		s = strings.TrimSuffix(s, "K")
	case strings.HasSuffix(s, "B"):
		s = strings.TrimSuffix(s, "B")
	}
	n, err := strconv.ParseInt(strings.TrimSpace(s), 10, 64)
	if err != nil || n <= 0 {
		return 0, fmt.Errorf("invalid byte size %q (use e.g. 500MB, 2GB)", raw)
	}
	return n * mult, nil
}

func openBrowser(targetURL string) error {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", targetURL)
	case "darwin":
		cmd = exec.Command("open", targetURL)
	default:
		cmd = exec.Command("xdg-open", targetURL)
	}
	return cmd.Start()
}

func printUsage() {
	fmt.Println("Usage:")
	fmt.Println("  kirimlan [flags]                   Start a 2-way LAN transfer & clipboard room")
	fmt.Println("  kirimlan send <file...> [flags]    Share specific file(s) immediately via QR")
	fmt.Println("  kirimlan version                   Print binary version")
	fmt.Println()
	fmt.Println("Flags:")
	fmt.Println("  --pin [4-digits]    Require a 4-digit PIN for new devices (auto-generated if omitted)")
	fmt.Println("  --port <num>        Bind a specific TCP port (default: random available port)")
	fmt.Println("  --dir <path>        Destination folder for received files (default: ./kirimlan-received)")
	fmt.Println("  --ip <ipv4>         Override auto-detected LAN IP address")
	fmt.Println("  --ephemeral         Auto-delete received files when the server exits")
	fmt.Println("  --max-size <size>   Optional per-file upload limit (e.g. 500MB, 2GB)")
	fmt.Println("  --no-open           Do not auto-open the host browser window")
}
