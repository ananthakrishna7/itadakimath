export type NutritionToolInput = {
  recipeName: string;
  ingredients: Array<{
    name: string;
    amount: string;
  }>;
};

export function buildNutritionTools() {
  return [
    {
      type: "function",
      name: "estimate_recipe_nutrition",
      description: "Estimate high-level nutrition signals for a recipe before it becomes a saved meal.",
      parameters: {
        type: "object",
        properties: {
          recipeName: { type: "string" },
          ingredients: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                amount: { type: "string" }
              },
              required: ["name", "amount"],
              additionalProperties: false
            }
          }
        },
        required: ["recipeName", "ingredients"],
        additionalProperties: false
      }
    }
  ];
}

type OpenAIClient = {
  responses: {
    create(input: Record<string, unknown>): Promise<unknown>;
  };
};

type OpenAIConstructor = new (config: { apiKey: string }) => OpenAIClient;

async function createOpenAIClient(apiKey: string): Promise<OpenAIClient> {
  const openaiModule = (await import("openai")) as unknown as { default: OpenAIConstructor };
  return new openaiModule.default({ apiKey });
}

export async function requestNutritionPlanWithTools(params: {
  apiKey: string;
  model: string;
  input: string;
}) {
  const client = await createOpenAIClient(params.apiKey);

  return client.responses.create({
    model: params.model,
    input: params.input,
    tools: buildNutritionTools()
  });
}
