# AI and Data Notes

## Can this work in a MERN stack?

Yes. Node can handle model calls, function/tool calling, embeddings, retrieval, and vector database clients. Python is useful for notebooks, training pipelines, and some ML libraries, but it is not required for NutriPilot's first production web/API layer.

## Function calling

OpenAI function calling lets the application define tools with JSON schemas, receive model-requested tool calls, execute application code, then send tool outputs back for a final response. That maps well to NutriPilot workflows such as:

- estimate nutrition for a recipe
- search pantry inventory
- compare grocery options
- explain why a meal plan fits a budget
- check preference and allergy constraints

Official docs: https://developers.openai.com/api/docs/guides/function-calling

## Chroma in Node

Chroma supports client/server mode and shows TypeScript usage with `ChromaClient` from the `chromadb` package. That means a Node API can talk to Chroma directly while Chroma runs as a separate service.

Official docs: https://docs.trychroma.com/docs/run-chroma/client-server

## Recommended production posture

Use an internal `VectorStore` interface instead of binding the whole app to Chroma. Chroma is good for local development and early retrieval. At higher scale or stronger operations requirements, the same interface can point to MongoDB Atlas Vector Search, pgvector, Qdrant, Pinecone, Weaviate, or another managed vector database.

## Suggested AI workflow

1. Normalize user inputs into structured nutrition/profile data.
2. Retrieve relevant recipe, preference, pantry, and budget context.
3. Ask the model for a constrained plan with function tools enabled.
4. Execute only whitelisted tools on the API side.
5. Validate output against health, allergy, and budget rules.
6. Cache safe intermediate results with short TTLs.
7. Store AI traces needed for debugging, not full sensitive prompts by default.

## Safety basics

- Keep medical claims conservative.
- Track source data used for recommendations.
- Separate allergy constraints from preferences.
- Require explicit consent for health-condition context.
- Add human review paths before clinical or disease-specific guidance.
