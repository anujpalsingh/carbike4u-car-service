import amqp from "amqplib";

let channel;
let connection;

export const connectRabbitMQ = async () => {
  const RABBITMQ_URL = process.env.RABBITMQ_URL || "amqp://rabbitmq";

  let retries = 10; // retry 10 times before failing
  while (retries) {
    try {
      connection = await amqp.connect(RABBITMQ_URL);
      channel = await connection.createChannel();

      //declare all your exchanges once here and u can use them with any publish
      await channel.assertExchange("car.service.events", "topic", {
        durable: true,
      });
      // await channel.assertExchange("dealer.service.events", "topic", { durable: true });

      console.log("RabbitMQ connected successfully");
      connection.on("close", () => console.log("RabbitMQ connection closed"));
      connection.on("error", (err) => console.error("RabbitMQ error:", err));
      return; // success, exit loop
    } catch (err) {
      console.log(
        `Failed to connect to RabbitMQ! Retries left: ${retries - 1}`,
        err
      );
      retries -= 1;
      await new Promise((res) => setTimeout(res, 5000)); // wait 5 seconds
    }
  }

  throw new Error("Could not connect to RabbitMQ after multiple retries.");
};

export const getChannel = async () => {
  if (!channel) {
    throw new Error(
      "RabbitMQ channel not initialized. Call connectRabbitMQ() first."
    );
  }
  return channel;
};
