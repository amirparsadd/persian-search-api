import { gerdoo } from "./gerdoo";
import { rismoon } from "./rismoon";
import { shaadbin } from "./shaadbin";
import { torob } from "./torob";
import { zarebin } from "./zarebin";

export const providers = { zarebin, gerdoo, shaadbin, torob, rismoon };
export type ProviderName = keyof typeof providers;
export function isProvider(name: string): name is ProviderName {
  return Object.hasOwn(providers, name);
}
