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

  it("koşu ve bekleme kütüphane klibiyle oynar", () => {
    expect(ACTION_CLIPS.run.clip).toBe("Jog_Fwd_Loop");
    expect(ACTION_CLIPS.idle.clip).toBe("Idle_Loop");
  });
});
