import type { Playbook } from "@/engine/types";
import { buffett } from "./buffett";
import { graham } from "./graham";
import { greenblatt } from "./greenblatt";
import { lynch } from "./lynch";
import { smith } from "./smith";

export const PLAYBOOKS: Playbook[] = [buffett, graham, lynch, greenblatt, smith];

export function getPlaybook(id: string): Playbook | undefined {
  return PLAYBOOKS.find((p) => p.id === id);
}

export { buffett, graham, greenblatt, lynch, smith };
