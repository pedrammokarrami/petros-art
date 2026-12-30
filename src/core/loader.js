async function fetchJSON(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`${path} answered ${response.status}`);
  }
  return response.json();
}

export async function loadCanvasData() {
  const [canvas, clusters, motion, library] = await Promise.all([
    fetchJSON('data/canvas.json'),
    fetchJSON('data/clusters.json'),
    fetchJSON('data/motion.json'),
    fetchJSON('data/library.json')
  ]);
  return { canvas, clusters, motion, library };
}
