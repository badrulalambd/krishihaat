import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("MONGODB_URI is not set");
}

declare global {
  var _mongoClient: MongoClient | undefined;
}

export const mongoClient = globalThis._mongoClient ?? new MongoClient(uri);

if (process.env.NODE_ENV !== "production") {
  globalThis._mongoClient = mongoClient;
}

export const mongodb = mongoClient.db(process.env.MONGODB_DB || "krishihaat");
