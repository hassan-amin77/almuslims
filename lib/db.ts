import { MongoClient, Collection, Document } from "mongodb";

const globalForMongo = globalThis as unknown as {
  _mongoClientPromise?: Promise<MongoClient>;
  _mongoIndexPromise?: Promise<void>;
};

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim().length > 0);
}

export async function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  if (!globalForMongo._mongoClientPromise) {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
    globalForMongo._mongoClientPromise = client.connect().catch((err) => {
      globalForMongo._mongoClientPromise = undefined;
      throw err;
    });
  }

  return globalForMongo._mongoClientPromise;
}

export async function getBlogPostsCollection<T extends Document = Document>(): Promise<Collection<T>> {
  const client = await getMongoClient();
  const dbName = process.env.MONGODB_DB?.trim() || "almuslims";
  const db = client.db(dbName);
  const collection = db.collection<T>("blog_posts");

  if (!globalForMongo._mongoIndexPromise) {
    globalForMongo._mongoIndexPromise = collection
      .createIndex({ slug: 1 }, { unique: true })
      .then(() => undefined)
      .catch((err) => {
        globalForMongo._mongoIndexPromise = undefined;
        console.error("Failed to ensure unique slug index on blog_posts:", err);
      });
  }

  await globalForMongo._mongoIndexPromise;
  return collection;
}
