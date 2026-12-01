import type { AxiosInstance } from "axios";
import type { Me } from "@exampleo-io/sdk";
import { useAuth } from "@tereo-io/react";
import { EXAMPLEO_API } from "@/lib/api";

/** The signed-in person, as `GET /v1/me` answers; @tereo-io/react keeps it as its user. */
export type SignedInUser = Me & { [key: string]: unknown };

/** The sign-in config's `loadUser`. */
export const loadMe = async (
  apis: Record<string, AxiosInstance>
): Promise<SignedInUser> => {
  const { data } = await apis[EXAMPLEO_API].get<Me>("/v1/me");
  return { ...data };
};

/** The signed-in person, for components under the auth gate. */
export const useMe = (): SignedInUser => {
  const { user } = useAuth<SignedInUser>();
  if (!user) throw new Error("useMe is used before sign-in");
  return user;
};
