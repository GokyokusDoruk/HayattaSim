import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ACTION_CLIPS, AVAILABLE_CLIPS } from "./avatar-actions";
import { ACTIONS } from "./pose";

describe("ACTION_CLIPS", () => {
  it("klip kullanan her iş animasyonunun klibi dosyada var", () => {
    for (const action of ACTIONS) {
      const clip = ACTION_CLIPS[action].clip;
      if (clip) expect(AVAILABLE_CLIPS).toContain(clip);
    }
  });

  it("döngüdeki klipler de dosyada var", () => {
    for (const action of ACTIONS) {
      for (const clip of ACTION_CLIPS[action].cycle ?? []) expect(AVAILABLE_CLIPS).toContain(clip);
    }
  });

  it("listedeki klipler animasyon dosyasıyla aynı", () => {
    const glb = readFileSync(join(__dirname, "../../assets/avatars/animations.glb"));
    const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString("utf8")) as {
      animations: { name: string }[];
    };
    expect(json.animations.map((a) => a.name).sort()).toEqual([...AVAILABLE_CLIPS].sort());
  });

  it("koşu ve bekleme kütüphane klibiyle oynar", () => {
    expect(ACTION_CLIPS.run.clip).toBe("Jog_Fwd_Loop");
    expect(ACTION_CLIPS.idle.clip).toBe("Idle_Loop");
  });
});
