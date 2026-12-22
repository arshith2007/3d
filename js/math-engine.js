/* ==========================================================
   SIGNALVERSE 3D — Differential Equation Math Engine
   Real analytical & RK4 numerical solvers for communication signals
   ========================================================== */

window.MathEngine = (function () {
  /**
   * 1. Exponential Decay: dS/dt = -kS
   *    Exact solution: S(t) = A * e^(-k*t)
   */
  function solveDecay({ A = 5, k = 0.35, T = 10, steps = 160 }) {
    const dt = T / steps;
    const t = [];
    const y = [];
    let peak = -Infinity;

    for (let i = 0; i <= steps; i++) {
      const ti = i * dt;
      const val = A * Math.exp(-k * ti);
      t.push(Number(ti.toFixed(2)));
      y.push(Number(val.toFixed(4)));
      if (Math.abs(val) > peak) peak = Math.abs(val);
    }

    const tau = k > 0 ? 1 / k : Infinity;
    return {
      t,
      y,
      equation: 'dS/dt = -kS',
      solution: `S(t) = ${A.toFixed(1)} · e^(-${k.toFixed(2)}t)`,
      finalVal: y[y.length - 1],
      peak,
      metricLabel: `τ = ${tau.toFixed(2)} s`,
      regime: k > 0.8 ? 'RAPID DECAY' : k > 0.2 ? 'EXPONENTIAL LOSS' : 'LOW LOSS'
    };
  }

  /**
   * 2. Harmonic Oscillation: d²y/dt² + ω²y = 0
   *    Initial conditions: y(0) = A, y'(0) = 0
   *    Exact solution: y(t) = A * cos(ωt)
   */
  function solveHarmonic({ A = 5, omega = 3, T = 10, steps = 200 }) {
    const dt = T / steps;
    const t = [];
    const y = [];
    let peak = -Infinity;

    for (let i = 0; i <= steps; i++) {
      const ti = i * dt;
      const val = A * Math.cos(omega * ti);
      t.push(Number(ti.toFixed(2)));
      y.push(Number(val.toFixed(4)));
      if (Math.abs(val) > peak) peak = Math.abs(val);
    }

    const period = omega > 0 ? (2 * Math.PI) / omega : Infinity;
    return {
      t,
      y,
      equation: 'd²y/dt² + ω²y = 0',
      solution: `y(t) = ${A.toFixed(1)} · cos(${omega.toFixed(1)}t)`,
      finalVal: y[y.length - 1],
      peak,
      metricLabel: `T = ${period.toFixed(2)} s`,
      regime: 'UNDAMPED WAVE'
    };
  }

  /**
   * 3. Damped Oscillation: d²y/dt² + 2β(dy/dt) + ω²y = 0
   *    Solved with 4th-order Runge-Kutta (RK4)
   *    Initial conditions: y(0) = A, v(0) = 0
   */
  function solveDamped({ A = 5, omega = 3, beta = 0.4, T = 10, steps = 240 }) {
    const dt = T / steps;
    const t = [0];
    const y = [A];
    let yi = A;
    let vi = 0;
    let peak = Math.abs(A);

    const accel = (pos, vel) => -2 * beta * vel - omega * omega * pos;

    for (let i = 1; i <= steps; i++) {
      const k1y = vi;
      const k1v = accel(yi, vi);

      const k2y = vi + 0.5 * dt * k1v;
      const k2v = accel(yi + 0.5 * dt * k1y, vi + 0.5 * dt * k1v);

      const k3y = vi + 0.5 * dt * k2v;
      const k3v = accel(yi + 0.5 * dt * k2y, vi + 0.5 * dt * k2v);

      const k4y = vi + dt * k3v;
      const k4v = accel(yi + dt * k3y, vi + dt * k3v);

      yi += (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
      vi += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);

      t.push(Number((i * dt).toFixed(2)));
      y.push(Number(yi.toFixed(4)));
      if (Math.abs(yi) > peak) peak = Math.abs(yi);
    }

    let regime = 'CRITICALLY DAMPED';
    if (Math.abs(beta - omega) < 0.08) regime = 'CRITICALLY DAMPED';
    else if (beta < omega) regime = 'UNDERDAMPED';
    else regime = 'OVERDAMPED';

    const settle = beta > 0.02 ? Math.min(T, 4 / beta) : Infinity;
    return {
      t,
      y,
      equation: 'd²y/dt² + 2β(dy/dt) + ω²y = 0',
      solution: `RK4: β=${beta.toFixed(2)}, ω=${omega.toFixed(1)}, y(0)=${A.toFixed(1)}`,
      finalVal: y[y.length - 1],
      peak,
      metricLabel: settle === Infinity ? '∞ (No decay)' : `ts ≈ ${settle.toFixed(2)} s`,
      regime
    };
  }

  /**
   * 4. Forced Signal Response: dS/dt + kS = I(t)
   *    Input I(t) = A * sin(ωt), S(0) = 0
   *    Solved with 4th-order Runge-Kutta (RK4)
   */
  function solveForced({ A = 5, omega = 3, k = 0.35, T = 10, steps = 240 }) {
    const dt = T / steps;
    const t = [0];
    const y = [0];
    const input = [0];
    let si = 0;
    let peak = 0;

    const f = (ti, s) => -k * s + A * Math.sin(omega * ti);

    for (let i = 1; i <= steps; i++) {
      const ti = (i - 1) * dt;
      const k1 = f(ti, si);
      const k2 = f(ti + 0.5 * dt, si + 0.5 * dt * k1);
      const k3 = f(ti + 0.5 * dt, si + 0.5 * dt * k2);
      const k4 = f(ti + dt, si + dt * k3);

      si += (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      const tn = i * dt;
      t.push(Number(tn.toFixed(2)));
      y.push(Number(si.toFixed(4)));
      input.push(Number((A * Math.sin(omega * tn)).toFixed(4)));
      if (Math.abs(si) > peak) peak = Math.abs(si);
    }

    const gain = A / Math.sqrt(k * k + omega * omega);
    return {
      t,
      y,
      input,
      equation: 'dS/dt + kS = I(t),  I(t) = A sin(ωt)',
      solution: `Steady-state gain ≈ ${gain.toFixed(2)}`,
      finalVal: y[y.length - 1],
      peak,
      metricLabel: `Gain = ${gain.toFixed(2)}`,
      regime: 'FORCED RESPONSE'
    };
  }

  return { solveDecay, solveHarmonic, solveDamped, solveForced };
})();
