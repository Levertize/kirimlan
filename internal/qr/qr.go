package qr

import (
	"fmt"
	"strings"

	qrcode "github.com/skip2/go-qrcode"
)

// RenderTerminal returns a compact UTF-8 half-block QR representation suitable for modern terminals.
func RenderTerminal(content string) (string, error) {
	q, err := qrcode.New(content, qrcode.Medium)
	if err != nil {
		return "", fmt.Errorf("generate qr code: %w", err)
	}
	q.DisableBorder = false
	bitmap := q.Bitmap()
	if len(bitmap) == 0 {
		return "", nil
	}

	var b strings.Builder
	rows := len(bitmap)
	cols := len(bitmap[0])

	// Pack 2 vertical rows per terminal line using Unicode half-blocks.
	// Note: Dark terminals expect inverted modules (white background = light block).
	for y := 0; y < rows; y += 2 {
		for x := 0; x < cols; x++ {
			topDark := bitmap[y][x]
			botDark := false
			if y+1 < rows {
				botDark = bitmap[y+1][x]
			}
			// Invert so light terminal pixels form the quiet white background around dark modules.
			topLight := !topDark
			botLight := !botDark

			switch {
			case topLight && botLight:
				b.WriteRune('█')
			case topLight && !botLight:
				b.WriteRune('▀')
			case !topLight && botLight:
				b.WriteRune('▄')
			default:
				b.WriteRune(' ')
			}
		}
		b.WriteByte('\n')
	}

	return b.String(), nil
}
