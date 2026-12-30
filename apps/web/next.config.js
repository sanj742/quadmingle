// Only the public page and static assets are exported. Express handles private data.
module.exports = {
  devIndicators: false,
  experimental: { cpus: 2 },
  ...(process.env.NODE_ENV === "production" ? { output: "export" } : {}),
};
