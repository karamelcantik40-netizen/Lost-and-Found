import type { ItemReport, MatchCandidate } from './types.ts';

const STOP_WORDS = new Set([
  'yang',
  'dan',
  'atau',
  'di',
  'ke',
  'dari',
  'pada',
  'untuk',
  'dengan',
  'ini',
  'itu',
  'ada',
  'milik',
  'warna',
  'berwarna',
  'sebuah',
  'satu',
  'barang',
  'hilang',
  'temuan',
  'ditemukan',
  'sekitar',
  'dekat',
  'area',
  'dalam',
  'luar',
  'nya',
  'saya',
  'aku',
  'punya',
]);

const SYNONYM_GROUPS: string[][] = [
  ['tumbler', 'botol', 'botolminum', 'minum', 'thermos', 'termos', 'flask', 'tupperware', 'corkcicle'],
  ['pink', 'merahmuda', 'rose', 'magenta', 'fuschia', 'salem'],
  ['hitam', 'black', 'gelap'],
  ['putih', 'white', 'cream', 'krem'],
  ['biru', 'blue', 'navy', 'dongker', 'tosca'],
  ['merah', 'red', 'maroon', 'marun'],
  ['hijau', 'green', 'army', 'mint', 'sage'],
  ['kuning', 'yellow', 'emas', 'gold'],
  ['ungu', 'purple', 'lilac', 'violet'],
  ['abu', 'abuabu', 'grey', 'gray', 'silver', 'perak'],
  ['coklat', 'cokelat', 'brown', 'mocca', 'khaki'],
  ['hp', 'handphone', 'ponsel', 'smartphone', 'iphone', 'samsung', 'xiaomi', 'oppo', 'vivo', 'realme', 'android'],
  ['dompet', 'wallet', 'pouch'],
  ['uang', 'duit', 'cash', 'tunai'],
  ['kunci', 'key', 'gantungan'],
  ['motor', 'sepeda', 'honda', 'yamaha', 'vario', 'beat', 'scoopy'],
  ['tas', 'ransel', 'backpack', 'totebag', 'selempang', 'bag'],
  ['kartu', 'ktm', 'ktp', 'sim', 'atm', 'flazz', 'emoney', 'pelajar', 'osis', 'idcard'],
  ['kacamata', 'glasses', 'frame', 'lensa'],
  ['jaket', 'hoodie', 'sweater', 'cardigan', 'almamater', 'jas'],
  ['buku', 'catatan', 'notebook', 'binder', 'modul', 'lks', 'map', 'novel'],
  ['pulpen', 'pena', 'pensil', 'tepak', 'kotakpensil', 'alat', 'spidol', 'tipex'],
  ['earphone', 'tws', 'airpods', 'headset', 'earbuds', 'headphone'],
  ['charger', 'kabel', 'powerbank', 'adapter', 'typec', 'casan'],
  ['jam', 'jamtangan', 'smartwatch', 'arloji', 'watch'],
  ['helm', 'helmet'],
  ['payung', 'umbrella'],
  ['mukena', 'sajadah', 'peci', 'kerudung', 'jilbab', 'hijab'],
  ['sepatu', 'sandal', 'kaoskaki', 'sneakers'],
  ['flashdisk', 'usb', 'ssd', 'laptop', 'macbook', 'ipad', 'tablet'],
];

const SYNONYM_CANONICAL = new Map<string, string>();
for (const group of SYNONYM_GROUPS) {
  const canonical = group[0];
  for (const word of group) {
    SYNONYM_CANONICAL.set(word, canonical);
  }
}

const COMPOUND_REPLACEMENTS: Array<[RegExp, string]> = [
  [/botol\s+minum/g, 'botolminum'],
  [/merah\s+muda/g, 'merahmuda'],
  [/abu\s*[-]?\s*abu/g, 'abuabu'],
  [/kotak\s+pensil/g, 'kotakpensil'],
  [/id\s+card/g, 'idcard'],
  [/jam\s+tangan/g, 'jamtangan'],
  [/kaos\s+kaki/g, 'kaoskaki'],
];

function extractTokens(text: string): { raw: Set<string>; canonical: Set<string> } {
  let normalized = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (const [pattern, replacement] of COMPOUND_REPLACEMENTS) {
    normalized = normalized.replace(pattern, replacement);
  }

  const raw = new Set<string>();
  const canonical = new Set<string>();

  for (const part of normalized.split(' ')) {
    if (!part || part.length < 2 || STOP_WORDS.has(part)) continue;
    raw.add(part);
    canonical.add(SYNONYM_CANONICAL.get(part) ?? part);
  }

  return { raw, canonical };
}

export function computeReportSimilarity(
  source: Pick<ItemReport, 'itemName' | 'description' | 'location'>,
  candidate: Pick<ItemReport, 'itemName' | 'description' | 'location'>
): { score: number; matchedTerms: string[]; reason: string } {
  const sourceName = extractTokens(source.itemName);
  const candidateName = extractTokens(candidate.itemName);

  const sourceAll = extractTokens(`${source.itemName} ${source.description}`);
  const candidateAll = extractTokens(`${candidate.itemName} ${candidate.description}`);

  if (sourceAll.canonical.size === 0 || candidateAll.canonical.size === 0) {
    return { score: 0, matchedTerms: [], reason: '' };
  }

  const nameMatches: string[] = [];
  for (const term of sourceName.canonical) {
    if (candidateName.canonical.has(term) || candidateAll.canonical.has(term)) {
      nameMatches.push(term);
    }
  }

  const allMatches = new Set<string>();
  for (const term of sourceAll.canonical) {
    if (candidateAll.canonical.has(term)) {
      allMatches.add(term);
    }
  }

  if (allMatches.size === 0) {
    return { score: 0, matchedTerms: [], reason: '' };
  }

  const unionSize = new Set([...sourceAll.canonical, ...candidateAll.canonical]).size;
  const jaccard = allMatches.size / Math.max(1, unionSize);
  const overlapMin =
    allMatches.size / Math.max(1, Math.min(sourceAll.canonical.size, candidateAll.canonical.size));
  const nameRatio =
    nameMatches.length / Math.max(1, Math.min(sourceName.canonical.size || 1, candidateName.canonical.size || 1));

  const score = Math.min(
    0.99,
    jaccard * 0.35 + overlapMin * 0.35 + nameRatio * 0.3
  );

  const matchedTerms = Array.from(allMatches);
  const reason = `Kemiripan kata kunci/ciri: ${matchedTerms.slice(0, 4).join(', ')}`;

  return { score, matchedTerms, reason };
}

export function findPotentialMatches(
  target: ItemReport,
  allReports: ItemReport[],
  minScore = 0.24
): MatchCandidate[] {
  const oppositeType = target.type === 'lost' ? 'found' : 'lost';
  const candidates: MatchCandidate[] = [];

  for (const item of allReports) {
    if (item.id === target.id) continue;
    if (item.type !== oppositeType) continue;
    if (item.status === 'Sudah Dikembalikan') continue;

    const { score, matchedTerms, reason } = computeReportSimilarity(target, item);
    if (score >= minScore && matchedTerms.length >= 1) {
      candidates.push({
        report: item,
        score: Number(score.toFixed(2)),
        matchedTerms,
        reason,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 5);
}
