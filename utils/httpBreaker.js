import axios from "axios";
import axiosRetry from "axios-retry";
import CircuitBreaker from "opossum";

export function createHttpBreaker({
  baseURL,
  axiosTimeout = 2000,
  retries = 2,
  breakerTimeout = 7000,
  errorThresholdPercentage = 50,
  resetTimeout = 30000,
}) {
  const http = axios.create({
    baseURL,
    timeout: axiosTimeout,
  });

  axiosRetry(http, {
    retries,
    retryCondition: (error) => {
      return (
        axiosRetry.isNetworkOrIdempotentRequestError(error) ||
        (error.response && error.response.status >= 500)
      );
    },
    retryDelay: (count) => {
      const baseDelay = 150;
      return baseDelay * 2 ** (count - 1) + Math.random() * 100; // exponential + jitter
    },
  });

  async function axiosRequest(config) {
    const response = await http(config);
    return response.data;
  }

  const breaker = new CircuitBreaker(axiosRequest, {
    timeout: breakerTimeout,
    errorThresholdPercentage,
    resetTimeout,
  });

  //   setInterval(() => {
  //   const stats = breaker.stats;
  //   console.log("📊 Breaker Stats:", {
  //     failures: stats.failures,
  //     successes: stats.successes,
  //     rejects: stats.rejects,
  //     fallbacks: stats.fallbacks,
  //   });
  // }, 5000);

  //   breaker.fallback(() => ({
  //   variant: null,
  //   message: "Fallback: CarService not reachable",
  // }));

  //   This object includes:

  //   breaker state
  //   breaker stats
  //   breaker options
  //   breaker events
  //   breaker.fire() method

  breaker.on("open", () => console.log("Circuit OPEN:", baseURL));
  breaker.on("halfOpen", () => console.log("Circuit HALF-OPEN:", baseURL));
  breaker.on("close", () => console.log("Circuit CLOSED:", baseURL));
  breaker.on("reject", () => console.log("Request rejected (OPEN):", baseURL));
  breaker.on("timeout", () => console.log("Breaker timeout:", baseURL));

  return breaker;
}
