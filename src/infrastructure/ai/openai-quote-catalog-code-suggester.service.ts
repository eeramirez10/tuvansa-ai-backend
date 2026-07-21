import OpenAI from "openai";
import {
  QuoteCatalogCodeSuggesterPort,
  QuoteCatalogCodeSuggestionInput,
} from "../../domain/contracts/quote-catalog-code-suggester.port";

export class OpenAiQuoteCatalogCodeSuggesterService implements QuoteCatalogCodeSuggesterPort {
  private readonly client: OpenAI;

  constructor(apiKey: string, private readonly model: string) {
    this.client = new OpenAI({ apiKey });
  }

  async suggest(input: QuoteCatalogCodeSuggestionInput): Promise<string> {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: [
            "Generate one stable internal code for a quotation catalog option.",
            "Translate the business meaning to concise English and use UPPER_SNAKE_CASE.",
            "Use only A-Z, 0-9 and underscores, with at most 80 characters.",
            "Follow the vocabulary and style of the existing codes, but never repeat one.",
            "Return only JSON with this shape: {\"code\":\"EXAMPLE_CODE\"}.",
          ].join(" "),
        },
        {
          role: "user",
          content: JSON.stringify({
            catalogType: input.type,
            visibleLabelInSpanish: input.label,
            existingCodes: input.existingCodes,
          }),
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error("La IA no devolvio un codigo interno.");

    let rawCode = "";
    try {
      const parsed = JSON.parse(content) as { code?: unknown };
      rawCode = typeof parsed.code === "string" ? parsed.code : "";
    } catch {
      throw new Error("La IA devolvio una respuesta invalida.");
    }

    const normalized = rawCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 80);
    if (!normalized) throw new Error("La IA no pudo generar un codigo valido.");

    const existing = new Set(input.existingCodes.map((code) => code.toUpperCase()));
    if (!existing.has(normalized)) return normalized;

    for (let suffix = 2; suffix <= 999; suffix += 1) {
      const suffixText = `_${suffix}`;
      const candidate = `${normalized.slice(0, 80 - suffixText.length)}${suffixText}`;
      if (!existing.has(candidate)) return candidate;
    }
    throw new Error("No se pudo generar un codigo interno unico.");
  }
}
