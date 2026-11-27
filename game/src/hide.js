// Gobble Dash v3 — hiding. One job: the HIDE verb.
// Hold DOWN beside a haystack and the turkey ducks inside it. While hidden
// the farmer loses the trail (the gap grows) but the turkey stops moving,
// so hiding trades distance for safety. The dog can sniff the spot out:
// a bark ends the hide with the turkey SPOTTED and the farmer sprinting.
// States: none -> ducking-in (0.3s, still visible) -> hidden -> spotted.
// Events returned by hideTick: { entered, spotted, exited, bonus }.
export function createHide() {
  return {
    state: 'none', // 'none' | 'ducking-in' | 'hidden' | 'spotted'
    t: 0,
    stackX: 0, // world x of the haystack being hidden in
    hideBonusGiven: false,
  };
}

export function hideTick(h, dt, ctx) {
  const ev = { entered: false, spotted: false, exited: false, bonus: 0 };
  const { duckHeld, nearStackX, onGround, dogBarked, jumpPressed, movePressed } = ctx;

  if (h.state === 'none') {
    if (duckHeld && onGround && nearStackX != null) {
      h.state = 'ducking-in';
      h.t = 0;
      h.stackX = nearStackX;
    }
    return ev;
  }

  if (h.state === 'ducking-in') {
    h.t += dt;
    if (!duckHeld || !onGround) {
      h.state = 'none';
      h.t = 0;
      return ev;
    }
    if (h.t >= 0.3) {
      h.state = 'hidden';
      h.t = 0;
      h.hideBonusGiven = false;
      ev.entered = true;
    }
    return ev;
  }

  if (h.state === 'hidden') {
    h.t += dt;
    // A full second hidden earns the hide bonus once.
    if (!h.hideBonusGiven && h.t >= 1.0) {
      h.hideBonusGiven = true;
      ev.bonus = 50;
    }
    if (dogBarked) {
      h.state = 'spotted';
      h.t = 0;
      ev.spotted = true;
      return ev;
    }
    // Leave by jumping or running off.
    if (jumpPressed || movePressed) {
      h.state = 'none';
      h.t = 0;
      ev.exited = true;
    }
    return ev;
  }

  // spotted: the farmer is sprinting in; the hide is blown. The turkey
  // bursts out on its own after a beat, or the player can jump out sooner.
  h.t += dt;
  if (jumpPressed || movePressed || h.t > 0.8) {
    h.state = 'none';
    h.t = 0;
    ev.exited = true;
  }
  return ev;
}

export function isHidden(h) {
  return h.state === 'hidden' || h.state === 'ducking-in';
}
