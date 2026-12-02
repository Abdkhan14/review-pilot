/** Checked in order: iPhones and iPads also claim "Mac OS X", and Android claims "Linux". */
const DEVICES: readonly [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Macintosh|Mac OS X/, "Mac"],
  [/Windows/, "Windows"],
  [/Linux/, "Linux"],
];

/** A short device name for a browser's user agent, e.g. "iPhone". */
export function deviceName(userAgent: string | null): string {
  const match = DEVICES.find(([pattern]) => pattern.test(userAgent ?? ""));
  return match ? match[1] : "Unknown";
}
