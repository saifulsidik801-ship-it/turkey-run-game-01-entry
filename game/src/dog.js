// Gobble Dash v3 — the farm dog. One job: hunt by smell.
// The dog runs ahead of the farmer, drops its nose to sniff, and when the
// turkey is hiding nearby it barks — the bark is what gives the hiding
// spot away. States: trail (running ahead), sniff (paused, nose down),
// bark (found you — the farmer sprints), lead (running back to the farmer
// to drag him to the spot). The dog never catches the turkey itself; it
// is the farmer's nose.
export function createDog(x) {
  return {
    x,
    state: 'trail', // 'trail' | 'sniff' | 'bark' | 'lead'
    t: 0, // time in the current state
    sniffT: 0, // how long the current sniff has lasted
    barked: false, // set true the frame a bark starts (main.js reads it)
    phase: Math.random() * 6,
  };
}

// dt seconds; ctx carries the live facts the dog reacts to.
// Returns nothing; read dog.barked (consumed by the caller) and dog.state.
export function dogTick(dog, dt, ctx) {
  const { turkeyX, farmerX, hidden, hideX, speed } = ctx;
  dog.barked = false;
  dog.t += dt;
  const ahead = turkeyX + 130; // the dog hunts ahead of the bird

  if (dog.state === 'trail') {
    // Run toward a point ahead of the turkey, a little faster than the run.
    const target = ahead;
    dog.x += Math.sign(target - dog.x) * Math.min(Math.abs(target - dog.x), (speed + 90) * dt);
    // Every few seconds, stop and sniff the ground.
    if (dog.t > 2.6 + Math.sin(dog.phase) * 0.8) {
      dog.state = 'sniff';
      dog.t = 0;
      dog.sniffT = 0;
    }
    // If the turkey is hiding just ahead, the scent is strong: sniff now.
    if (hidden && Math.abs(hideX - dog.x) < 260) {
      dog.state = 'sniff';
      dog.t = 0;
      dog.sniffT = 0;
    }
  } else if (dog.state === 'sniff') {
    dog.sniffT += dt;
    // Sniffing near a hiding turkey finds it fast; sniffing empty ground
    // takes a while and ends with nothing.
    const nearHide = hidden && Math.abs(hideX - dog.x) < 190;
    const findTime = nearHide ? 1.0 : 1.6;
    if (dog.sniffT >= findTime) {
      if (nearHide) {
        dog.state = 'bark';
        dog.t = 0;
        dog.barked = true;
      } else {
        dog.state = 'trail';
        dog.t = 0;
      }
    }
  } else if (dog.state === 'bark') {
    // Bark for a beat, then run back to fetch the farmer.
    if (dog.t > 0.9) {
      dog.state = 'lead';
      dog.t = 0;
    }
  } else if (dog.state === 'lead') {
    // Sprint back toward the farmer; once close, resume the trail.
    dog.x += Math.sign(farmerX - dog.x) * Math.min(Math.abs(farmerX - dog.x), 620 * dt);
    if (Math.abs(dog.x - farmerX) < 40 || dog.t > 1.4) {
      dog.state = 'trail';
      dog.t = 0;
    }
  }

  // Never fall far behind the farmer or run absurdly far ahead.
  if (dog.x < farmerX - 60) dog.x = farmerX - 60;
  if (dog.x > turkeyX + 320) dog.x = turkeyX + 320;
}
