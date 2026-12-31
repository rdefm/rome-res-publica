// files.ts hashes a file only to notice that it changed, so this need not be
// SHA-1: two 32-bit FNV-1a passes will do.

export function createHash(_algorithm: string) {
  let text = '';
  const hash = {
    update(more: string) { text += more; return hash; },
    digest(_encoding: 'hex') {
      return [0x811c9dc5, 0x01000193].map(seed => {
        let h = seed;
        for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
        return (h >>> 0).toString(16).padStart(8, '0');
      }).join('');
    },
  };
  return hash;
}
