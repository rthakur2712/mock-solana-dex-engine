/**
 * Simple async sleep helper used to simulate latency across mock services.
 */
export const sleep = (ms: number): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms));
};


