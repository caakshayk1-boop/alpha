const end = (s) => s.replace(/[\s.:;,-]+$/, "").replace(/([^!?])$/, "$1.");
export function script(s) {
  const clean = (v) =>
    String(v || "")
      .replace(/https?:\/\/\S+/gi, "")
      .replace(/[\*#|]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const headline = clean(s.short || s.title),
    summary = clean(s.summary),
    impact = clean(s.why);
  // Start with the reported change. Avoid reading a headline twice.
  const copy =
    summary.length > 42 && summary.split(/\s/).length >= 8 ? summary : headline;
  const parts = [end(copy)];
  if (s.ai && impact && impact !== copy) parts.push(end(impact));
  else if (
    copy === headline &&
    summary.length > 15 &&
    !headline.includes(summary) &&
    !summary.includes(headline)
  )
    parts.push(end(summary));
  return parts
    .join(" ")
    .replace(/\bFP&A\b/gi, "F P and A")
    .replace(
      /\b(NSE|BSE|RBI|GST|GDP|IPO|UAE|AI|USD|KL|CEO|CFO|US|UK|ITC)\b/g,
      (v) => v.split("").join(" "),
    )
    .replace(
      /₹\s*([\d,.]+)(?:\s*(crore|lakh|million|billion|trillion))?/gi,
      (_, n, u) => n.replace(/,$/, "") + " " + (u ? u + " " : "") + "rupees",
    )
    .replace(/(\d)%/g, "$1 percent")
    .replace(/\s[–—]\s/g, ", ")
    .slice(0, 650);
}
export function mp3(bytes, range) {
  const size = bytes.byteLength;
  const headers = {
    "Content-Type": "audio/mpeg",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=1800",
    "X-Content-Type-Options": "nosniff",
  };
  const match = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match)
    return new Response(bytes, {
      headers: { ...headers, "Content-Length": String(size) },
    });
  const start = match[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match[2]));
  const last =
    match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start > last)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": "bytes */" + size },
    });
  return new Response(bytes.slice(start, last + 1), {
    status: 206,
    headers: {
      ...headers,
      "Content-Range": "bytes " + start + "-" + last + "/" + size,
      "Content-Length": String(last - start + 1),
    },
  });
}
