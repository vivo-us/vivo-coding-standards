let draining = false;

// Set at the start of shutdown: readiness fails so the load balancer stops
// sending traffic while in-flight work finishes.
export const startDraining = (): void => {
  draining = true;
};

export const isDraining = (): boolean => draining;
