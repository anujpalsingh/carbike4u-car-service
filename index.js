import mongoose from "mongoose";
import app from "./app.js";
import { connectRabbitMQ } from "./config/rabbitmq/rabbitmq.js";

const startServer = async () => {
  try {
    if (!process.env.MONGODB_URL) {
      throw new Error("MONGODB_URL not found!");
    }
    if (!process.env.MONGO_DB_NAME) {
      throw new Error("MONGO_DB_NAME not found!");
    }
    await mongoose.connect(process.env.MONGODB_URL, {
      dbName: process.env.MONGO_DB_NAME,
      serverSelectionTimeoutMS: 5000, //fail fast in 5sec , default is 30sec
      // maxPoolSize: 10, // ideal for microservices
      // socketTimeoutMS: 45000, // avoid long operations killing connection
      // heartbeatFrequencyMS: 10000, // detect disconnect fast
      // autoIndex: false, // disable auto index in production
      family: 4, //force IPv4 (important for docker) cause IPv6 sometimes fails in docker
    });
    console.log("Mongodb successfully connected.");

    const PORT = process.env.PORT || 8000;
    await connectRabbitMQ();

    app.listen(PORT, "0.0.0.0", () => {
      console.log("Server is running on: ", PORT);
      console.log("Env:", process.env.NODE_ENV || 7000);
    });
  } catch (err) {
    console.log("Server startUp failed for dealerService! -> ", err);
    process.exit(1); // this makes the server to immedietly exit the process with status code 1 and the docker sees it as a failure and restart the process.
  }
};

startServer();
