import OpenAI from "openai";
import {
  TechnicalDataSuggesterPort,
  type TechnicalDataBatchSuggestion,
  type TechnicalDataBatchSuggestionInput,
  type TechnicalDataSuggestion,
  type TechnicalDataSuggestionInput,
} from "../../domain/contracts/technical-data-suggester.port";

const FAMILY_LABELS: Record<string, string> = {
  PIPE: "Tubería",
  VALVE: "Válvula",
  FITTING: "Conexión",
  FLANGE: "Brida",
  GASKET: "Empaque",
  FASTENER: "Tornillería",
  OTHER: "Otro",
};

export class OpenAiTechnicalDataSuggesterService implements TechnicalDataSuggesterPort {
  private readonly client: OpenAI;

  constructor(apiKey: string, private readonly model: string) {
    this.client = new OpenAI({ apiKey });
  }

  async suggest(input: TechnicalDataSuggestionInput): Promise<TechnicalDataSuggestion> {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: [
            "You extract technical data for industrial piping products.",
            "Choose exactly one family: PIPE, VALVE, FITTING, FLANGE, GASKET, FASTENER, OTHER.",
            "Return only facts explicitly supported by either description; never invent values.",
            "Use stable English UPPER_SNAKE_CASE attribute keys and concise Spanish labels.",
            "Useful keys include MATERIAL, STANDARD, GRADE, NOMINAL_DIAMETER, SCHEDULE, THICKNESS, PRESSURE_CLASS, FIGURE, CONNECTION, BODY_MATERIAL, TRIM, OPERATION, MANUFACTURING, LENGTH and FACE.",
            "Confidence values must be between 0 and 1.",
            "Return JSON: {family,familyLabel,confidence,attributes:[{key,label,value,confidence,evidence}]}",
          ].join(" "),
        },
        { role: "user", content: JSON.stringify(input) },
      ],
    });
    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error("La IA no devolvió datos técnicos.");
    return this.normalizeSuggestion(JSON.parse(content) as Partial<TechnicalDataSuggestion>);
  }

  async suggestBatch(inputs: TechnicalDataBatchSuggestionInput[]): Promise<TechnicalDataBatchSuggestion> {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: [
            "You extract technical data for multiple industrial piping products.",
            "Return exactly one result for every input itemId and preserve each itemId verbatim.",
            "Choose exactly one family per item: PIPE, VALVE, FITTING, FLANGE, GASKET, FASTENER, OTHER.",
            "Return only facts explicitly supported by the descriptions; never invent values.",
            "Use stable English UPPER_SNAKE_CASE attribute keys and concise Spanish labels.",
            "Useful keys include MATERIAL, STANDARD, GRADE, NOMINAL_DIAMETER, SCHEDULE, THICKNESS, PRESSURE_CLASS, FIGURE, CONNECTION, BODY_MATERIAL, TRIM, OPERATION, MANUFACTURING, LENGTH and FACE.",
            "Confidence values must be between 0 and 1.",
            "Return JSON: {items:[{itemId,family,familyLabel,confidence,attributes:[{key,label,value,confidence,evidence}]}]}",
          ].join(" "),
        },
        { role: "user", content: JSON.stringify({ items: inputs }) },
      ],
    });
    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error("La IA no devolvió datos técnicos por lote.");
    const parsed = JSON.parse(content) as { items?: unknown };
    if (!Array.isArray(parsed.items)) throw new Error("La IA devolvió un lote técnico inválido.");
    const requestedIds = new Set(inputs.map((input) => input.itemId));
    const returnedIds = new Set<string>();
    const items = parsed.items.flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const raw = entry as Record<string, unknown>;
      const itemId = typeof raw.itemId === "string" ? raw.itemId.trim() : "";
      if (!requestedIds.has(itemId) || returnedIds.has(itemId)) return [];
      returnedIds.add(itemId);
      return [{ itemId, ...this.normalizeSuggestion(raw as Partial<TechnicalDataSuggestion>) }];
    });
    if (items.length === 0) throw new Error("La IA no pudo relacionar los datos técnicos con las partidas.");
    return { items };
  }

  private normalizeSuggestion(parsed: Partial<TechnicalDataSuggestion>): TechnicalDataSuggestion {
    const family = typeof parsed.family === "string" && FAMILY_LABELS[parsed.family.toUpperCase()]
      ? parsed.family.toUpperCase()
      : "OTHER";
    const attributes = Array.isArray(parsed.attributes)
      ? parsed.attributes.flatMap((entry) => {
          if (!entry || typeof entry !== "object") return [];
          const raw = entry as unknown as Record<string, unknown>;
          const key = typeof raw.key === "string" ? raw.key.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_") : "";
          const value = typeof raw.value === "string" ? raw.value.trim() : "";
          if (!key || !value) return [];
          return [{
            key,
            label: typeof raw.label === "string" && raw.label.trim() ? raw.label.trim() : key,
            value,
            confidence: Math.min(1, Math.max(0, Number(raw.confidence) || 0)),
            evidence: typeof raw.evidence === "string" ? raw.evidence.trim() : "",
          }];
        })
      : [];
    return {
      family,
      familyLabel: FAMILY_LABELS[family],
      confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0)),
      attributes,
    };
  }
}
