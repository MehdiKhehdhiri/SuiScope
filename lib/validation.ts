const digestPattern = /^[A-Za-z0-9+/_:-]+$/;

export const normalizeDigest = (value: string) => value.trim();

export const isLikelyDigest = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  const normalized = normalizeDigest(value).replace(/^0x/i, "");
  return (
    normalized.length >= 8 &&
    normalized.length <= 130 &&
    digestPattern.test(normalized)
  );
};
