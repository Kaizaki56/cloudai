import { FileItem, formatBytes, formatDate, getStorageUsage, isImageFile } from '@cloudmind/shared';

export type AiActionType =
  | 'summarize'
  | 'qna'
  | 'outline'
  | 'explain'
  | 'study_notes'
  | 'extract_tags'
  | 'compare';

export interface AnalyzedFileInsights {
  text?: string;
  wordCount?: number;
  lineCount?: number;
  headings?: string[];
  keywords: string[];
  summary: string;
  imageMeta?: {
    width: number;
    height: number;
    orientation: 'landscape' | 'portrait' | 'square';
    megapixels: string;
  };
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'your', 'have', 'are', 'was',
  'were', 'will', 'would', 'could', 'should', 'into', 'about', 'there', 'their',
  'they', 'them', 'then', 'than', 'when', 'where', 'what', 'which', 'while', 'been',
  'being', 'more', 'most', 'some', 'such', 'only', 'over', 'also', 'just', 'like',
  'make', 'made', 'each', 'other', 'very', 'here', 'does', 'done', 'using', 'used',
  'const', 'return', 'import', 'export', 'function', 'class', 'true', 'false', 'null'
]);

const TEXT_EXTENSIONS = /\.(txt|md|markdown|json|js|jsx|ts|tsx|py|html|css|scss|yaml|yml|xml|sh|sql|log|csv|ini|env|conf|java|c|cpp|go|rs)$/i;

export function isTextReadableFile(file: FileItem): boolean {
  return (
    file.category === 'code' ||
    TEXT_EXTENSIONS.test(file.name) ||
    Boolean(file.mimeType?.startsWith('text/')) ||
    file.mimeType === 'application/json'
  );
}

function extractKeywordsFromText(text: string, fallbackName: string, category: string): string[] {
  const counts = new Map<string, number>();
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

  for (const w of words) {
    counts.set(w, (counts.get(w) || 0) + 1);
  }

  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word]) => word);

  if (top.length > 0) return top;

  const nameTokens = fallbackName
    .toLowerCase()
    .replace(/\.[^/.]+$/, '')
    .split(/[^a-z0-9]+/)
    .filter(w => w.length >= 3);
  return Array.from(new Set([category, ...nameTokens])).slice(0, 6);
}

function buildTextSummary(file: FileItem, text: string): {
  summary: string;
  wordCount: number;
  lineCount: number;
  headings: string[];
  keywords: string[];
} {
  const lines = text.split(/\r?\n/);
  const nonEmptyLines = lines.map(l => l.trim()).filter(Boolean);
  const words = text.trim().split(/\s+/).filter(Boolean);
  const keywords = extractKeywordsFromText(text, file.name, file.category);

  // Extract markdown headings or key structural lines
  const headings = nonEmptyLines
    .filter(l => /^#{1,4}\s+/.test(l) || /^[A-Z][A-Za-z0-9\s]{3,50}:$/.test(l))
    .map(l => l.replace(/^#{1,4}\s+/, '').replace(/:$/, ''))
    .slice(0, 8);

  // JSON special handling
  if (/\.json$/i.test(file.name) || file.mimeType === 'application/json') {
    try {
      const parsed = JSON.parse(text);
      const isArr = Array.isArray(parsed);
      const keys = !isArr && parsed && typeof parsed === 'object' ? Object.keys(parsed) : [];
      const summary = isArr
        ? `JSON array with ${parsed.length} items. ${keys.length ? '' : `Sample fields: ${Object.keys(parsed[0] || {}).slice(0, 6).join(', ') || 'primitives'}.`}`
        : `JSON object containing ${keys.length} top-level key${keys.length === 1 ? '' : 's'}: ${keys.slice(0, 8).join(', ')}${keys.length > 8 ? ', ...' : ''}.`;
      return { summary, wordCount: words.length, lineCount: lines.length, headings: keys.slice(0, 8), keywords };
    } catch {
      // Fall through to generic text summary
    }
  }

  // CSV special handling
  if (/\.csv$/i.test(file.name) && nonEmptyLines.length > 0) {
    const headers = nonEmptyLines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
    const dataRows = Math.max(0, nonEmptyLines.length - 1);
    const summary = `CSV dataset with ${dataRows} row${dataRows === 1 ? '' : 's'} and ${headers.length} column${headers.length === 1 ? '' : 's'} (${headers.slice(0, 6).join(', ')}${headers.length > 6 ? ', ...' : ''}).`;
    return { summary, wordCount: words.length, lineCount: lines.length, headings: headers.slice(0, 8), keywords };
  }

  // Generic prose / code summary: pick first few informative sentences/lines
  const sentences = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(s => s.length > 20);

  const summary = sentences.length > 0
    ? sentences.slice(0, 3).join(' ').slice(0, 360)
    : nonEmptyLines.slice(0, 4).join(' · ').slice(0, 320) || `Text file (${words.length} words, ${lines.length} lines).`;

  return { summary, wordCount: words.length, lineCount: lines.length, headings, keywords };
}

function loadImageDimensions(url: string): Promise<AnalyzedFileInsights['imageMeta'] | undefined> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(undefined), 5000);
    img.onload = () => {
      window.clearTimeout(timer);
      const width = img.naturalWidth || 0;
      const height = img.naturalHeight || 0;
      if (!width || !height) {
        resolve(undefined);
        return;
      }
      const orientation = width > height ? 'landscape' : height > width ? 'portrait' : 'square';
      const megapixels = ((width * height) / 1_000_000).toFixed(2);
      resolve({ width, height, orientation, megapixels });
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(undefined);
    };
    img.src = url;
  });
}

async function extractPdfText(url: string): Promise<{ text: string; pageCount: number } | undefined> {
  try {
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const buffer = await res.arrayBuffer();
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
    const doc = await pdfjs.getDocument({ data: buffer }).promise;
    const maxPages = Math.min(doc.numPages, 25);
    const pageTexts: string[] = [];
    for (let i = 1; i <= maxPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const line = content.items
        .map((item: any) => ('str' in item ? item.str : ''))
        .join(' ')
        .trim();
      if (line) pageTexts.push(line);
    }
    const text = pageTexts.join('\n\n').slice(0, 120000);
    return text.trim() ? { text, pageCount: doc.numPages } : undefined;
  } catch {
    return undefined;
  }
}

export async function inspectFileContent(
  file: FileItem,
  getUrl: (file: FileItem, inline?: boolean) => Promise<string | undefined>
): Promise<AnalyzedFileInsights> {
  const fallbackKeywords = file.aiTags && file.aiTags.length > 0
    ? file.aiTags
    : extractKeywordsFromText(file.aiSummary || '', file.name, file.category);

  try {
    const url = await getUrl(file, true);
    if (url && (file.category === 'pdf' || /\.pdf$/i.test(file.name))) {
      const pdfData = await extractPdfText(url);
      if (pdfData) {
        const parsed = buildTextSummary(file, pdfData.text);
        return {
          text: pdfData.text,
          wordCount: parsed.wordCount,
          lineCount: pdfData.pageCount,
          headings: parsed.headings,
          keywords: parsed.keywords,
          summary: `${parsed.summary} (${pdfData.pageCount} page${pdfData.pageCount === 1 ? '' : 's'})`
        };
      }
    }

    if (url && isTextReadableFile(file)) {
      const res = await fetch(url);
      if (res.ok) {
        const rawText = (await res.text()).slice(0, 120000);
        if (rawText.trim().length > 0) {
          const parsed = buildTextSummary(file, rawText);
          return {
            text: rawText,
            wordCount: parsed.wordCount,
            lineCount: parsed.lineCount,
            headings: parsed.headings,
            keywords: parsed.keywords,
            summary: parsed.summary
          };
        }
      }
    }

    if (url && isImageFile(file)) {
      const imageMeta = await loadImageDimensions(url);
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      const summary = imageMeta
        ? `${imageMeta.orientation.charAt(0).toUpperCase() + imageMeta.orientation.slice(1)} image (${imageMeta.width} × ${imageMeta.height} px, ${imageMeta.megapixels} MP) — "${cleanName}".`
        : file.aiSummary || `Image asset "${cleanName}" (${formatBytes(file.size)}).`;
      return {
        keywords: Array.from(new Set([
          ...fallbackKeywords,
          ...(imageMeta ? [imageMeta.orientation, `${imageMeta.width}x${imageMeta.height}`] : [])
        ])).slice(0, 8),
        summary,
        imageMeta
      };
    }
  } catch {
    // Fall back gracefully to metadata synthesis
  }

  const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
  return {
    keywords: fallbackKeywords,
    summary: file.aiSummary || `${file.category.toUpperCase()} document "${cleanName}" (${formatBytes(file.size)}) stored in your CloudMind workspace.`
  };
}

function answerQuestionFromText(text: string, question: string): string | null {
  const qTerms = question
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP_WORDS.has(w));

  if (qTerms.length === 0) return null;

  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  const scored = lines.map((line, index) => {
    const lower = line.toLowerCase();
    let score = 0;
    for (const term of qTerms) {
      if (lower.includes(term)) score += 1;
    }
    return { line, index, score };
  }).filter(x => x.score > 0);

  if (scored.length === 0) return null;

  const topMatches = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(m => `• Line ${m.index + 1}: \`${m.line.slice(0, 180)}${m.line.length > 180 ? '...' : ''}\``);

  return `**Relevant excerpts found in the file:**\n\n${topMatches.join('\n')}`;
}

export function synthesizeFileAiResponse(
  file: FileItem,
  action: AiActionType,
  insights: AnalyzedFileInsights,
  question?: string,
  targetFile?: FileItem
): string {
  const cleanName = (file.name || 'Document').replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
  const categoryUpper = (file.category || 'document').toUpperCase();
  const tagsList = insights.keywords.join(', ');
  const statsLine = insights.wordCount !== undefined
    ? `• **Content Stats:** ${insights.wordCount.toLocaleString()} words · ${insights.lineCount?.toLocaleString()} lines`
    : insights.imageMeta
      ? `• **Resolution:** ${insights.imageMeta.width} × ${insights.imageMeta.height} px (${insights.imageMeta.megapixels} MP, ${insights.imageMeta.orientation})`
      : '';

  switch (action) {
    case 'summarize':
      return `### 📋 Executive Summary: ${file.name}\n\n${insights.summary}\n\n**Key Details:**\n• **Classification:** ${categoryUpper}\n• **File Size:** ${formatBytes(file.size)}\n${statsLine ? `${statsLine}\n` : ''}• **Last Modified:** ${formatDate(file.updatedAt)}\n• **Extracted Topics:** ${tagsList}`;

    case 'outline': {
      const sections = insights.headings && insights.headings.length > 0
        ? insights.headings.map((h, i) => `${i + 1}. **${h}**`).join('\n')
        : `1. **Overview & Classification** (${categoryUpper}, ${formatBytes(file.size)})\n2. **Core Content** (${cleanName})\n3. **Topics & Metadata** (${tagsList})`;
      return `### 📝 Structured Outline: ${file.name}\n\n${sections}\n\n• **Last Updated:** ${formatDate(file.updatedAt)}`;
    }

    case 'explain':
      return `### 💡 Plain Language Explanation: ${file.name}\n\n${insights.summary}\n\n• **What it is:** A ${categoryUpper} file (${formatBytes(file.size)})${insights.imageMeta ? ` measuring ${insights.imageMeta.width}×${insights.imageMeta.height}px` : ''}.\n• **Key Topics:** ${tagsList}\n• **Best use:** Searchable by keywords in AI Search, shareable with teammates, and previewable inline.`;

    case 'study_notes': {
      const keyPoints = insights.headings && insights.headings.length > 0
        ? insights.headings.slice(0, 5).map(h => `• ${h}`).join('\n')
        : `• Primary subject: ${cleanName}\n• Key topics: ${tagsList}`;
      return `### 🎓 Study & Reference Notes: ${file.name}\n\n**📌 Summary:**\n${insights.summary}\n\n**📋 Key Checkpoints:**\n${keyPoints}\n${statsLine ? `${statsLine}\n` : ''}\n**💡 Review Prompt:**\n• How does **${cleanName}** connect to ${insights.keywords.slice(0, 3).join(', ')}?`;
    }

    case 'extract_tags':
      return `### 🏷️ Extracted Keywords & Tags: ${file.name}\n\n${insights.keywords.map(t => `• \`#${t}\``).join('\n')}\n\n**Suggested Searches:**\n• "${cleanName}"\n• "${file.category} ${insights.keywords[0] || ''}"`;

    case 'compare': {
      if (!targetFile) return 'Please select a second document to compare.';
      const sizeDiff = Math.abs(file.size - targetFile.size);
      const largerName = file.size >= targetFile.size ? file.name : targetFile.name;
      const newerName = file.updatedAt >= targetFile.updatedAt ? file.name : targetFile.name;
      return `### ⚖️ Comparison: ${file.name} vs ${targetFile.name}\n\n• **Formats:** ${file.category.toUpperCase()} vs ${targetFile.category.toUpperCase()}\n• **Sizes:** ${formatBytes(file.size)} vs ${formatBytes(targetFile.size)} (**${largerName}** is larger by ${formatBytes(sizeDiff)})\n• **Modified:** ${formatDate(file.updatedAt)} vs ${formatDate(targetFile.updatedAt)} (**${newerName}** is newer)\n• **${file.name}:** ${insights.summary}\n• **${targetFile.name}:** ${targetFile.aiSummary || `Standard ${targetFile.category} file.`}`;
    }

    case 'qna':
    default: {
      const q = (question || '').toLowerCase();
      if (/summar|brief|overview|tldr|takeaway/.test(q)) {
        return synthesizeFileAiResponse(file, 'summarize', insights);
      }
      if (/outline|structure|sections|heading/.test(q)) {
        return synthesizeFileAiResponse(file, 'outline', insights);
      }
      if (/keyword|tag|topic/.test(q)) {
        return synthesizeFileAiResponse(file, 'extract_tags', insights);
      }
      if (/explain|simple|meaning/.test(q)) {
        return synthesizeFileAiResponse(file, 'explain', insights);
      }
      if (/size|big|large|bytes/.test(q)) {
        return `**${file.name}** is **${formatBytes(file.size)}** (${file.size.toLocaleString()} bytes).`;
      }
      if (/when|date|modified|updated|created/.test(q)) {
        return `**${file.name}** was last modified on **${formatDate(file.updatedAt)}** (created ${formatDate(file.createdAt)}).`;
      }
      if (/dimension|resolution|width|height|pixel|aspect/.test(q) && insights.imageMeta) {
        return `**${file.name}** is **${insights.imageMeta.width} × ${insights.imageMeta.height} px** (${insights.imageMeta.megapixels} MP, ${insights.imageMeta.orientation}).`;
      }
      if (insights.text && question) {
        const excerptAnswer = answerQuestionFromText(insights.text, question);
        if (excerptAnswer) {
          return `### 💬 Answer from **${file.name}**\n\n${excerptAnswer}\n\n**Summary context:** ${insights.summary}`;
        }
      }
      return `### **${file.name}**\n\n${insights.summary}\n\n• **Format:** ${categoryUpper} · **Size:** ${formatBytes(file.size)}\n${statsLine ? `${statsLine}\n` : ''}• **Tags:** ${tagsList}`;
    }
  }
}

export function answerWorkspaceQuestion(
  userText: string,
  files: FileItem[],
  quotaBytes?: number
): string {
  const q = userText.toLowerCase();
  const active = files.filter(f => !f.isDeleted);
  const trashed = files.filter(f => f.isDeleted);
  const starred = active.filter(f => f.isStarred);

  if (/storage|quota|space|usage|how much/.test(q)) {
    const used = active.reduce((sum, f) => sum + f.size, 0);
    const usage = getStorageUsage(used, quotaBytes);
    const topFiles = [...active].sort((a, b) => b.size - a.size).slice(0, 3);
    const topList = topFiles.length
      ? topFiles.map(f => `• **${f.name}** — ${formatBytes(f.size)}`).join('\n')
      : '• No active files yet.';
    return `### 💾 Storage Overview\n\n• **Used:** ${formatBytes(usage.used)} of ${formatBytes(usage.quota)} (${usage.displayPercentage})\n• **Free Space:** ${formatBytes(usage.remaining)}\n• **Active Files:** ${active.length} (${trashed.length} in Trash)\n\n**Largest Files:**\n${topList}`;
  }

  if (/largest|biggest|heaviest/.test(q)) {
    if (active.length === 0) return 'You have no active files in your drive yet.';
    const top = [...active].sort((a, b) => b.size - a.size).slice(0, 5);
    return `### 📦 Largest Files\n\n${top.map((f, i) => `${i + 1}. **${f.name}** — ${formatBytes(f.size)} (${f.category})`).join('\n')}`;
  }

  if (/recent|latest|newest/.test(q)) {
    if (active.length === 0) return 'You have no active files in your drive yet.';
    const recent = [...active].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);
    return `### 🕒 Most Recent Files\n\n${recent.map(f => `• **${f.name}** (${f.category}, ${formatBytes(f.size)}) — ${formatDate(f.updatedAt)}`).join('\n')}`;
  }

  if (/star|favorite|bookmark/.test(q)) {
    if (starred.length === 0) return 'You have no starred files yet.';
    return `### ⭐ Starred Files (${starred.length})\n\n${starred.slice(0, 8).map(f => `• **${f.name}** (${formatBytes(f.size)})`).join('\n')}`;
  }

  if (/how many|count|total|summary of my drive|overview/.test(q)) {
    const byCategory = active.reduce<Record<string, number>>((acc, f) => {
      acc[f.category] = (acc[f.category] || 0) + 1;
      return acc;
    }, {});
    const breakdown = Object.entries(byCategory)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, count]) => `• **${cat.toUpperCase()}**: ${count}`)
      .join('\n');
    return `### 📊 Workspace Summary\n\nYou have **${active.length} active file${active.length === 1 ? '' : 's'}** (${starred.length} starred, ${trashed.length} in Trash).\n\n${breakdown || '• No files uploaded yet.'}`;
  }

  const terms = q
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 2 && !STOP_WORDS.has(t) && !['show', 'find', 'files', 'file', 'list'].includes(t));

  if (terms.length > 0) {
    const matches = active.filter(f =>
      terms.some(t =>
        f.name.toLowerCase().includes(t) ||
        f.aiTags?.some(tag => tag.toLowerCase().includes(t)) ||
        f.aiSummary?.toLowerCase().includes(t) ||
        f.category.toLowerCase().includes(t)
      )
    );
    if (matches.length > 0) {
      const list = matches.slice(0, 6).map(f =>
        `• **${f.name}** (${f.category}, ${formatBytes(f.size)})${f.aiSummary ? ` — ${f.aiSummary.slice(0, 90)}` : ''}`
      ).join('\n');
      return `Found **${matches.length} matching file${matches.length === 1 ? '' : 's'}**:\n\n${list}${matches.length > 6 ? `\n\n...and ${matches.length - 6} more.` : ''}`;
    }
  }

  return `I can analyze specific documents or answer workspace questions. Try asking:\n\n• *"How much storage am I using?"*\n• *"Show my largest files"*\n• *"Show my recent files"*\n• *"Summary of my drive"*\n\nOr **select a file** from the dropdown above to summarize, extract keywords, or inspect its contents.`;
}
