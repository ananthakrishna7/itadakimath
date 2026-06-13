export type VectorMetadata = Record<string, string | number | boolean | null>;

export type VectorDocument = {
  id: string;
  text: string;
  metadata?: VectorMetadata;
};

export type VectorSearchResult = {
  id: string;
  score?: number;
  metadata?: VectorMetadata;
};

export interface VectorStore {
  upsert(collection: string, documents: VectorDocument[]): Promise<void>;
  query(collection: string, text: string, limit: number): Promise<VectorSearchResult[]>;
}
