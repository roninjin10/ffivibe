// Count LF bytes in vector-sized chunks, then handle the unpadded tail.
export fn count_lf(data: [*]const u8, len: usize) usize {
    const Vec = @Vector(32, u8);
    const lf: Vec = @splat(10);
    var i: usize = 0;
    var count: usize = 0;
    while (len - i >= 32) : (i += 32) {
        const chunk: Vec = data[i..][0..32].*;
        const mask: u32 = @bitCast(chunk == lf);
        count += @popCount(mask);
    }
    while (i < len) : (i += 1) count += @intFromBool(data[i] == 10);
    return count;
}
