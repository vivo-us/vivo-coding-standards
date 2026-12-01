let started = false;
let draining = false;

// Set once start() has finished: until then readiness fails, so no traffic
// arrives before the pod can serve it.
export const markStarted = (): void => {
  started = true;
};

// Set at the start of shutdown: readiness fails so the load balancer stops
// sending traffic while in-flight work finishes.
export const startDraining = (): void => {
  draining = true;
};

export const isStarted = (): boolean => started;

export const isDraining = (): boolean => draining;
