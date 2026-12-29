import mongoose from "mongoose";
import app from "../src/app.js";

let connectionPromise: Promise<typeof mongoose> | undefined;

export default async function handler(request: Parameters<typeof app>[0], response: Parameters<typeof app>[1]) {
  if (process.env.MONGODB_URI && mongoose.connection.readyState !== 1) {
    connectionPromise ??= mongoose.connect(process.env.MONGODB_URI);
    await connectionPromise;
  }
  return app(request, response);
}
