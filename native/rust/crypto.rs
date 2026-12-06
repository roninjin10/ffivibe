//! Byte RLE for repeated data. Records are (nonzero count, value).
//! Return zero for empty input, malformed records or insufficient space.
use std::slice;

// Reject overlapping ranges before creating disjoint Rust references.
fn disjoint(src: *const u8, n: usize, dst: *mut u8, cap: usize) -> bool {
    let (a, b) = (src as usize, dst as usize);
    a != 0 && b != 0 && n > 0 && cap > 0 &&
        (a.saturating_add(n) <= b || b.saturating_add(cap) <= a)
}

/// Safety: arguments must describe valid, live byte views for the entire call.
#[no_mangle]
pub unsafe extern "C" fn rle_encode(src: *const u8, n: usize, dst: *mut u8, cap: usize) -> usize {
    if !disjoint(src, n, dst, cap) { return 0; }
    let input = slice::from_raw_parts(src, n);
    let out = slice::from_raw_parts_mut(dst, cap);
    let (mut i, mut j) = (0, 0);
    while i < n {
        if cap - j < 2 { return 0; }
        let start = i;
        i += 1;
        while i < n && i - start < 255 && input[i] == input[start] { i += 1; }
        out[j] = (i - start) as u8;
        out[j + 1] = input[start];
        j += 2;
    }
    j
}

/// Safety: same buffer contract as rle_encode. Discard output on failure.
#[no_mangle]
pub unsafe extern "C" fn rle_decode(src: *const u8, n: usize, dst: *mut u8, cap: usize) -> usize {
    if n % 2 != 0 || !disjoint(src, n, dst, cap) { return 0; }
    let input = slice::from_raw_parts(src, n);
    let out = slice::from_raw_parts_mut(dst, cap);
    let mut j = 0;
    for pair in input.chunks_exact(2) {
        let count = pair[0] as usize;
        if count == 0 || count > cap - j { return 0; }
        out[j..j+count].fill(pair[1]);
        j += count;
    }
    j
}
