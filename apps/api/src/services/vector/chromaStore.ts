import type { VectorDocument, VectorSearchResult, VectorStore } from "./vectorStore.js";

type ChromaCollection = {
  upsert(input: {
    ids: string[];
    documents: string[];
    metadatas?: Array<Record<string, unknown>>;
  }): Promise<void>;
  query(input: {
    queryTexts: string[];
    nResults: number;
  }): Promise<{
    ids?: string[][];
    distances?: number[][];
    metadatas?: Array<Array<Record<string, unknown> | null>>;
  }>;
};

type ChromaClientLike = {
  getOrCreateCollection(input: { name: string }): Promise<ChromaCollection>;
};

type ChromaConstructor = new (options?: Record<string, unknown>) => ChromaClientLike;

async function createClient(url: string): Promise<ChromaClientLike> {
  const chromaModule = (await import("chromadb")) as unknown as { ChromaClient: ChromaConstructor };
  const endpoint = new URL(url);

  return new chromaModule.ChromaClient({
    host: endpoint.hostname,
    port: endpoint.port ? Number(endpoint.port) : undefined,
    ssl: endpoint.protocol === "https:"
  });
}

export class ChromaVectorStore implements VectorStore {
  private readonly clientPromise: Promise<ChromaClientLike>;

  constructor(chromaUrl: string) {
    this.clientPromise = createClient(chromaUrl);
  }

  async upsert(collectionName: string, documents: VectorDocument[]) {
    if (documents.length === 0) return;

    const client = await this.clientPromise;
    const collection = await client.getOrCreateCollection({ name: collectionName });

    await collection.upsert({
      ids: documents.map((document) => document.id),
      documents: documents.map((document) => document.text),
      metadatas: documents.map((document) => document.metadata ?? {})
    });
  }

  async query(collectionName: string, text: string, limit: number): Promise<VectorSearchResult[]> {
    const client = await this.clientPromise;
    const collection = await client.getOrCreateCollection({ name: collectionName });
    const result = await collection.query({ queryTexts: [text], nResults: limit });

    return (result.ids?.[0] ?? []).map((id, index) => ({
      id,
      score: result.distances?.[0]?.[index],
      metadata: result.metadatas?.[0]?.[index] ?? undefined
    }));
  }
}
