export function foodVoice(value:unknown):value is string {
  if(typeof value!=="string" || !value.trim() || value.length>600) return false;
  const text=value.normalize("NFKC");
  return !/\b(?:a[.\s-]*i|artificial intelligence|llms?|macros?|calories?|kcals?|kilocalories?|grams?|milligrams?)\b|\d[\s-]*(?:k?cal|m?g|gr|carbs?|protein|fat)\b|\b(?:protein|carbs?|fat|cal)\b.{0,12}\d|\d+\s*%/i.test(text);
}
