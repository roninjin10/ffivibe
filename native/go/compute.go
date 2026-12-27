package main

// #include <stdint.h>
import "C"
import "unsafe"

// moving_mean uses shorter prefixes until the first window fills.
// No Go references to either caller-owned array survive the call.
//
//export moving_mean
func moving_mean(src *C.double, n C.size_t, dst *C.double, cap C.size_t, width C.uint32_t) C.size_t {
	if width == 0 || n == 0 || cap < n {
		return 0
	}
	x := unsafe.Slice(src, int(n))
	y := unsafe.Slice(dst, int(n))
	w := int(width)
	var head C.double
	for i, v := range x[:min(len(x), w)] {
		head += v
		y[i] = head / C.double(i+1)
	}
	// Later windows join a suffix of the previous block to a prefix of this one.
	// Nothing is subtracted, so a sample stops mattering once it leaves the window.
	for start := w; start < len(x); start += w {
		end := min(start+w, len(x))
		var tail C.double
		for i := start + w - 1; i >= start; i-- {
			if i < end {
				y[i] = tail
			}
			tail += x[i-w]
		}
		head = 0
		for i := start; i < end; i++ {
			head += x[i]
			y[i] = (y[i] + head) / C.double(w)
		}
	}
	return n
}

func main() {}
