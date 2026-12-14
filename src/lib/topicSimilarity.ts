const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'of', 'to', 'in', 'for', 'with', 'on',
  'by', 'at', 'from', 'into', 'about', 'as', 'is', 'are', 'was', 'were', 'be',
  'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
  'could', 'should', 'can', 'may', 'might', 'this', 'that', 'these', 'those',
  'how', 'why', 'what', 'when', 'where', 'who', 'which', 'your', 'you', 'our',
  'their', 'its', 'it', 'they', 'them', 'we', 'us', 'new', 'most', 'ever',
  'real', 'true', 'secret', 'secrets', 'story', 'untold', 'mystery', 'mysteries',
  'breaking', 'news', 'latest', 'update', 'explained', 'inside', 'actually',
]);

export function normalizeTopicSlug(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .replace(/\s+/g, '-');
  return (cleaned || 'topic').slice(0, 300);
}

export function extractKeywords(title: string): string[] {
  const tokens = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    if (!seen.has(token)) {
      seen.add(token);
      unique.push(token.slice(0, 55));
      if (unique.length >= 12) break;
    }
  }
  return unique;
}

export interface ExistingTopicComparable {
  topicTitle: string;
  normalizedTopicSlug?: string;
  keywords?: string[];
}

export function isNearDuplicateTopic(
  candidateTitle: string,
  candidateKeywords: string[] | undefined,
  existingList: ExistingTopicComparable[]
): boolean {
  const candSlug = normalizeTopicSlug(candidateTitle);
  const candPlain = candSlug.replace(/-/g, ' ').trim();
  const candSet = new Set(
    (candidateKeywords && candidateKeywords.length > 0
      ? candidateKeywords
      : extractKeywords(candidateTitle)
    ).map((k) => k.toLowerCase())
  );

  for (const item of existingList) {
    const exSlug = item.normalizedTopicSlug || normalizeTopicSlug(item.topicTitle);
    const exPlain = exSlug.replace(/-/g, ' ').trim();

    if (candSlug === exSlug) {
      return true;
    }

    if (
      candPlain.length >= 10 &&
      exPlain.length >= 10 &&
      (candPlain.includes(exPlain) || exPlain.includes(candPlain))
    ) {
      return true;
    }

    const exSet = new Set(
      (item.keywords && item.keywords.length > 0
        ? item.keywords
        : extractKeywords(item.topicTitle)
      ).map((k) => k.toLowerCase())
    );

    if (candSet.size === 0 || exSet.size === 0) continue;

    let overlap = 0;
    for (const kw of candSet) {
      if (exSet.has(kw)) overlap++;
    }

    const minSize = Math.min(candSet.size, exSet.size);
    const unionSize = candSet.size + exSet.size - overlap;
    const overlapCoeff = minSize > 0 ? overlap / minSize : 0;
    const jaccard = unionSize > 0 ? overlap / unionSize : 0;

    if ((overlap >= 2 && overlapCoeff >= 0.6) || jaccard >= 0.45) {
      return true;
    }
  }

  return false;
}
