import { getChannel } from "../../config/rabbitmq/rabbitmq.js";

export const createChannel = async () => {
  return await getChannel();
};

export const publishVariantCreated = async (variant) => {
  const channel = await createChannel();

  await channel.publish(
    "car.service.events",
    "variant.created",
    Buffer.from(JSON.stringify(variant)),
    { persistent: true }
  );
  // console.log(" -> publish the variant.created");
};

export const publishVariantDeleted = async (variant) => {
  const channel = await createChannel();

  await channel.publish(
    "car.service.events",
    "variants.deleted",
    Buffer.from(JSON.stringify(variant)),
    { persistent: true }
  );
  // console.log("publish the variant.deleted");
};

export const publishVariantUpdate = async (variant) => {
  const channel = await createChannel();

  await channel.publish(
    "car.service.events",
    "variant.updated",
    Buffer.from(JSON.stringify(variant)),
    { persistent: true }
  );
  // console.log("publish the variant.updated");
};
