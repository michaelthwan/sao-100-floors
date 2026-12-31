// Only registered imports may run. Never construct an import path from a URL.
const params = new URLSearchParams(globalThis.location?.search);
export function select(slot, baseline, choices) {
  const variant = params.has('debug') && params.get('tech')?.split(',').find(s => s.startsWith(slot + ':'))?.slice(slot.length + 1);
  return variant && Object.hasOwn(choices, variant) ? choices[variant]() : baseline;
}
