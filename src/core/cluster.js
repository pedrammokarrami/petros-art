function tagTokens(item) {
  const source = [item.genre, ...(item.tags || [])].filter(Boolean).join(' ');
  return new Set(
    source
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length > 2)
  );
}

export function buildClusters(index, clusterDefs = []) {
  const clusters = clusterDefs
    .map((definition) => {
      const items = index.items
        .filter((item) => item.category === definition.id)
        .sort((a, b) => String(b.downloadedAt || '').localeCompare(String(a.downloadedAt || '')));
      return {
        id: definition.id,
        label: definition.label,
        folder: definition.folder,
        accent: definition.accent,
        icon: definition.icon,
        order: Number(definition.order) || 0,
        count: items.length,
        bytes: items.reduce((sum, item) => sum + (item.sizeBytes || 0), 0),
        items
      };
    })
    .sort((a, b) => a.order - b.order);

  const tagSets = new Map();
  for (const cluster of clusters) {
    const merged = new Set();
    for (const item of cluster.items) {
      for (const token of tagTokens(item)) merged.add(token);
    }
    tagSets.set(cluster.id, merged);
  }

  const nodes = clusters.map((cluster) => ({
    id: cluster.id,
    label: cluster.label,
    accent: cluster.accent,
    weight: cluster.count
  }));
  const edges = [];
  for (let i = 0; i < clusters.length; i += 1) {
    for (let j = i + 1; j < clusters.length; j += 1) {
      const left = tagSets.get(clusters[i].id);
      const right = tagSets.get(clusters[j].id);
      const shared = [...left].filter((token) => right.has(token));
      if (shared.length > 0) {
        edges.push({ from: clusters[i].id, to: clusters[j].id, shared });
      }
    }
  }

  return {
    clusters,
    graph: { nodes, edges },
    summary: {
      clusters: clusters.length,
      indexed: index.items.length,
      populated: clusters.filter((cluster) => cluster.count > 0).length
    }
  };
}
