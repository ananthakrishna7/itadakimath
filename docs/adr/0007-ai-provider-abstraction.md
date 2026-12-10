# 0007 — Provider-agnostic AI layer, bring your own key

- Status: Accepted
- Date: 2026-12-10

## Decision
All model calls go through an internal `AiProvider` interface (chat with tools, structured output,
vision, embeddings). Adapters:
- **OpenAI-compatible**, which covers many hosted APIs as well as local Ollama, LM Studio and vLLM
- **Anthropic**

The provider is chosen per purpose (chat, parse, vision, embeddings) in admin settings. The
orchestrator owns tool whitelists, deterministic validation and the `ai_runs` audit
([AI_ARCHITECTURE.md](../AI_ARCHITECTURE.md)).

![AI request](../diagrams/seq-ai-request.png)

## Consequences
- Self-hosters can run fully local. Cloud bundles a provider without code changes.
- Prompts are versioned (`prompt_version`) and tested against fixtures per provider class.
- Every AI feature needs a non-AI fallback path.
