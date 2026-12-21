import dotenv from "dotenv";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const require = createRequire(new URL("../node_modules/mongoose/package.json", import.meta.url));
const { MongoClient } = require("mongodb");

const SOURCE_DB_NAME = "test";
const DESTINATION_DB_NAME = "krishihaat";
const COLLECTION_NAME = "crops";

async function run() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is not set.");
  }

  const client = new MongoClient(uri);

  try {
    await client.connect();

    const sourceCollection = client.db(SOURCE_DB_NAME).collection(COLLECTION_NAME);
    const destinationCollection = client
      .db(DESTINATION_DB_NAME)
      .collection(COLLECTION_NAME);

    const [sourceCountBefore, destinationCountBefore] = await Promise.all([
      sourceCollection.countDocuments(),
      destinationCollection.countDocuments(),
    ]);

    console.log(`Source: ${SOURCE_DB_NAME}.${COLLECTION_NAME} (${sourceCountBefore} documents)`);
    console.log(
      `Destination: ${DESTINATION_DB_NAME}.${COLLECTION_NAME} (${destinationCountBefore} documents)`
    );

    if (sourceCountBefore === 0) {
      console.log("Status: stopped. Source collection is empty; nothing to copy.");
      return;
    }

    if (destinationCountBefore > 0) {
      console.log("Status: stopped. Destination already contains documents; no changes made.");
      return;
    }

    const documents = await sourceCollection.find({}).toArray();

    if (documents.length === 0) {
      console.log("Status: stopped. No source documents found to copy.");
      return;
    }

    const insertResult = await destinationCollection.insertMany(documents, { ordered: true });

    const [sourceCountAfter, destinationCountAfter] = await Promise.all([
      sourceCollection.countDocuments(),
      destinationCollection.countDocuments(),
    ]);

    console.log(`Inserted: ${insertResult.insertedCount} documents`);
    console.log(`Source after copy: ${SOURCE_DB_NAME}.${COLLECTION_NAME} (${sourceCountAfter} documents)`);
    console.log(
      `Destination after copy: ${DESTINATION_DB_NAME}.${COLLECTION_NAME} (${destinationCountAfter} documents)`
    );

    if (sourceCountAfter === sourceCountBefore && destinationCountAfter === sourceCountBefore) {
      console.log("Status: success. Source unchanged and destination counts match.");
    } else {
      console.log("Status: warning. Copy completed but counts did not match as expected.");
      process.exitCode = 1;
    }
  } finally {
    await client.close();
    console.log("Status: MongoDB connection closed.");
  }
}

run().catch((error) => {
  console.error(`Status: failed. ${error.message}`);
  process.exitCode = 1;
});
