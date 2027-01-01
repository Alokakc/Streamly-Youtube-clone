// "Music, music ,  Gaming," -> ["music", "gaming"]
export const normalizeTags = (tags) => {
  const list = Array.isArray(tags) ? tags : String(tags || "").split(",");
  return [...new Set(list.map((t) => String(t).trim().toLowerCase()).filter(Boolean))];
};

// Keeps an uploaded file name safe to use inside an S3 key.
export const sanitizeFileName = (name) =>
  String(name || "file").replace(/[^\w.-]/g, "_").slice(-100);
