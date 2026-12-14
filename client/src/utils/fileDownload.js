export function extractFilenameFromHeaders(headers = {}, fallback = 'sma-posts.json') {
  const disposition =
    headers['content-disposition'] || headers['Content-Disposition'] || '';
  const match = disposition.match(/filename="?([^";\n]+)"?/i);
  return match && match[1] ? match[1] : fallback;
}

export function downloadBlobFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
