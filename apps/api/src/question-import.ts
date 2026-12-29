const aliases: Record<string, string[]> = {
  domain: ["domain", "subject"],
  type: ["type", "questiontype"],
  prompt: ["prompt", "question"],
  topic: ["topic"],
  marks: ["marks", "mark", "score", "points"],
  difficulty: ["difficulty", "level"],
  modelAnswer: ["modelanswer", "answer", "referenceanswer"],
  keywords: ["keywords", "keyword"],
  correctOptions: ["correctoptions", "correctoption", "correct"],
  options: ["options"]
};

function normalizeKey(key: string) {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function textValue(value: unknown) {
  if (value === undefined || value === null) return "";
  if (typeof value === "object" && "text" in value) return String((value as { text: unknown }).text ?? "").trim();
  if (typeof value === "object" && "result" in value) return String((value as { result: unknown }).result ?? "").trim();
  return String(value).trim();
}

export function questionImportRow(row: Record<string, unknown>) {
  const cells = new Map(Object.entries(row).map(([key, value]) => [normalizeKey(key), value]));

  function value(field: string) {
    for (const key of aliases[field]) {
      const text = textValue(cells.get(key));
      if (text) return text;
    }
    return "";
  }

  const rawOptions = value("options");
  let options: { text: string; correct: boolean }[] = [];

  if (rawOptions) {
    options = JSON.parse(rawOptions) as { text: string; correct: boolean }[];
  } else {
    const optionEntries = [...cells.entries()]
      .map(([key, val]) => {
        const match = /^option(\d+)$/.exec(key);
        return match ? { index: Number(match[1]), text: textValue(val) } : null;
      })
      .filter((entry): entry is { index: number; text: string } => !!entry && !!entry.text)
      .sort((a, b) => a.index - b.index);

    const correctTokens = value("correctOptions")
      .split(/[|,;]/)
      .map(s => s.trim())
      .filter(Boolean);

    const correctIndices = new Set(
      correctTokens.map(token => Number(token)).filter(n => Number.isInteger(n) && n > 0)
    );
    const correctTexts = new Set(correctTokens.map(token => token.toLowerCase()));

    options = optionEntries.map(entry => ({
      text: entry.text,
      correct: correctIndices.has(entry.index) || correctTexts.has(entry.text.toLowerCase())
    }));
  }

  const rawKeywords = value("keywords");
  const keywords = rawKeywords
    ? rawKeywords.split(rawKeywords.includes("|") ? "|" : ",").map(s => s.trim()).filter(Boolean)
    : [];

  return {
    domain: value("domain"),
    type: value("type").toUpperCase(),
    prompt: value("prompt"),
    topic: value("topic"),
    marks: Number(value("marks")),
    difficulty: value("difficulty").toUpperCase(),
    modelAnswer: value("modelAnswer"),
    keywords,
    options
  };
}
