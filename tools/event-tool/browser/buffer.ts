// The part of Node's `Buffer` that images.ts uses.

class Bytes extends Uint8Array {
  equals(other: Uint8Array) {
    return this.length === other.length && this.every((byte, i) => byte === other[i]);
  }
}

export const Buffer = { from: (bytes: ArrayLike<number> | ArrayBuffer) => new Bytes(bytes as ArrayLike<number>) };
