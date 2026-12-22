/* ==========================================================
   SIGNALVERSE 3D — Main Application & Game Controller
   ========================================================== */

(function () {
  const STORAGE_KEY = 'signalverse3d_save_v1';

  const MISSIONS = [
    {
      id: 1,
      code: 'MISSION 01',
      title: 'SIGNAL TRANSMISSION',
      shortDesc: 'Tune amplitude and frequency to lock the wave onto Tower-B.',
      sceneMode: 'mission1',
      equation: 'y(t) = A · sin(ωt)   [d²y/dt² + ω²y = 0]',
      targetScore: 250,
      sliders: [
        { key: 'amp', label: 'Amplitude (A)', min: 0.4, max: 3.0, step: 0.1, value: 0.9 },
        { key: 'freq', label: 'Frequency (ω)', min: 1.0, max: 6.0, step: 0.1, value: 1.6 }
      ],
      evaluate: (s) => {
        const ampErr = Math.abs(s.amp - 2.0) / 2.0;
        const freqErr = Math.abs(s.freq - 3.6) / 3.6;
        const strength = Math.max(0, Math.min(100, Math.round((1 - (ampErr * 0.5 + freqErr * 0.5)) * 100)));
        const lock = strength >= 86 ? strength : Math.round(strength * 0.85);
        window.Scene3D.setParams({ amplitude: s.amp, frequency: s.freq, noise: 0, attenuation: 0.05 });
        return {
          strength,
          lock,
          won: strength >= 88,
          msg: strength >= 88 ? 'LOCK ACHIEVED! Carrier wave synchronized with Tower-B.' : 'Target: A ≈ 2.0, ω ≈ 3.6 rad/s to maximize receiver lock.'
        };
      }
    },
    {
      id: 2,
      code: 'MISSION 02',
      title: 'SIGNAL INTERFERENCE',
      shortDesc: 'Suppress simulated channel noise using damping & amplitude control.',
      sceneMode: 'mission2',
      equation: 'd²y/dt² + 2β(dy/dt) + ω²y = N(t)',
      targetScore: 300,
      sliders: [
        { key: 'amp', label: 'Carrier Boost (A)', min: 0.8, max: 3.2, step: 0.1, value: 1.2 },
        { key: 'filter', label: 'Noise Filter (β)', min: 0.0, max: 1.0, step: 0.05, value: 0.15 }
      ],
      evaluate: (s) => {
        const residualNoise = Math.max(0, 0.95 - s.filter);
        const snrScore = Math.max(0, Math.min(100, Math.round((s.amp / 3.0) * 45 + s.filter * 62 - residualNoise * 25)));
        const lock = Math.max(0, Math.min(100, Math.round(s.filter * 100 * (s.amp >= 1.8 ? 1 : 0.72))));
        window.Scene3D.setParams({ amplitude: s.amp, frequency: 3.4, noise: residualNoise, attenuation: 0.08 });
        return {
          strength: snrScore,
          lock,
          won: lock >= 82 && s.amp >= 1.8,
          msg: lock >= 82 && s.amp >= 1.8 ? 'CHANNEL STABILIZED! Noise suppressed below threshold.' : 'Boost carrier (A ≥ 1.8) and raise Noise Filter (β ≥ 0.82).'
        };
      }
    },
    {
      id: 3,
      code: 'MISSION 03',
      title: 'SIGNAL ATTENUATION',
      shortDesc: 'Counteract exponential loss over distance modeled by dS/dt = -kS.',
      sceneMode: 'mission3',
      equation: 'dS/dt = -kS   ⇒   S(t) = A · e^(-kt)',
      targetScore: 350,
      sliders: [
        { key: 'k', label: 'Attenuation Const. (k)', min: 0.05, max: 0.95, step: 0.05, value: 0.7 },
        { key: 'amp', label: 'Tx Power (A)', min: 1.0, max: 3.4, step: 0.1, value: 1.5 }
      ],
      evaluate: (s) => {
        const received = s.amp * Math.exp(-s.k * 2.2);
        const strength = Math.max(0, Math.min(100, Math.round((received / 2.2) * 100)));
        const lock = s.k <= 0.25 ? strength : Math.round(strength * 0.75);
        window.Scene3D.setParams({ amplitude: s.amp, frequency: 2.8, noise: 0.0, attenuation: s.k });
        return {
          strength,
          lock,
          won: strength >= 80 && s.k <= 0.25,
          msg: strength >= 80 && s.k <= 0.25 ? 'LOW-LOSS LINK ESTABLISHED! Decay compensated.' : 'Lower attenuation constant (k ≤ 0.25) and keep Tx power strong.'
        };
      }
    },
    {
      id: 4,
      code: 'MISSION 04',
      title: 'SATELLITE COMMUNICATION',
      shortDesc: 'Align uplink power and frequency to lock onto the orbiting satellite.',
      sceneMode: 'satellite',
      equation: 'dS/dt + kS = I(t)   [Earth ⇄ Orbit Link]',
      targetScore: 400,
      sliders: [
        { key: 'power', label: 'Uplink Power', min: 0.2, max: 1.0, step: 0.05, value: 0.4 },
        { key: 'freq', label: 'Carrier Band (GHz)', min: 1.0, max: 12.0, step: 0.2, value: 3.2 }
      ],
      evaluate: (s) => {
        const freqAlign = Math.max(0, 1 - Math.abs(s.freq - 8.4) / 6.0);
        const strength = Math.max(0, Math.min(100, Math.round(s.power * 60 + freqAlign * 40)));
        const lock = strength;
        window.Scene3D.setParams({ satellitePower: lock / 100 });
        return {
          strength,
          lock,
          won: lock >= 85,
          msg: lock >= 85 ? 'ORBITAL LOCK CONFIRMED! Telemetry flowing.' : 'Set Uplink Power ≥ 0.85 and tune Carrier Band near 8.4 GHz.'
        };
      }
    },
    {
      id: 5,
      code: 'MISSION 05',
      title: 'NETWORK RESTORATION',
      shortDesc: 'Click disconnected magenta 3D nodes in the viewport to restore the mesh.',
      sceneMode: 'network',
      equation: 'dN/dt = α(N_max - N)   [Mesh Connectivity]',
      targetScore: 500,
      sliders: [],
      evaluate: () => {
        const online = window.Scene3D.getNetworkOnlineCount();
        const total = 6;
        const pct = Math.round((online / total) * 100);
        return {
          strength: pct,
          lock: pct,
          won: online === total,
          msg: online === total ? 'ALL 6 NODES ONLINE! Network fully restored.' : `Nodes online: ${online}/${total}. Click the glowing magenta nodes in 3D space.`
        };
      }
    }
  ];

  const ACHIEVEMENTS = [
    { id: 'first_link', title: 'First Signal Lock', desc: 'Complete Mission 01', icon: '📡' },
    { id: 'noise_slayer', title: 'Noise Suppressor', desc: 'Complete Mission 02', icon: '🛡️' },
    { id: 'decay_master', title: 'Decay Tactician', desc: 'Complete Mission 03', icon: '📉' },
    { id: 'orbit_commander', title: 'Orbital Commander', desc: 'Complete Mission 04', icon: '🛰️' },
    { id: 'grid_savior', title: 'Mesh Architect', desc: 'Restore all 6 nodes', icon: '🌐' }
  ];

  let state = {
    score: 0,
    completed: [],
    achievements: []
  };

  let activeMission = MISSIONS[0];
  let sliderValues = {};
  let simPaused = false;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.score === 'number') state = parsed;
      }
    } catch (_) {}
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function showToast(text) {
    const el = document.getElementById('toast');
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function switchView(viewName) {
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.getElementById(`view-${viewName}`).classList.add('active');

    const hud = document.getElementById('global-hud');
    if (viewName === 'landing') {
      hud.classList.add('hidden');
      window.Scene3D.setMode('landing');
      window.Scene3D.setParams({ amplitude: 1.6, frequency: 3.0, noise: 0, attenuation: 0.12 });
    } else {
      hud.classList.remove('hidden');
    }

    document.querySelectorAll('.nav-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    if (viewName === 'dashboard') {
      renderDashboard();
      window.Scene3D.setMode('landing');
    } else if (viewName === 'missions') {
      window.Scene3D.setMode(activeMission.sceneMode);
      evaluateActiveMission();
    } else if (viewName === 'lab') {
      window.DiffEqLab.update();
    }
  }

  function renderDashboard() {
    document.getElementById('hud-score').textContent = String(state.score).padStart(4, '0');
    document.getElementById('dash-score').textContent = state.score;
    document.getElementById('dash-progress').textContent = `${state.completed.length} / ${MISSIONS.length}`;
    document.getElementById('dash-progress-bar').style.width = `${(state.completed.length / MISSIONS.length) * 100}%`;
    document.getElementById('dash-strength').textContent = state.completed.length === MISSIONS.length ? '100%' : `${72 + state.completed.length * 5}%`;
    document.getElementById('dash-status').textContent = state.completed.length === MISSIONS.length ? 'NETWORK MAX' : 'SYNCHRONIZED';

    const grid = document.getElementById('mission-grid');
    grid.innerHTML = '';
    MISSIONS.forEach((m) => {
      const done = state.completed.includes(m.id);
      const card = document.createElement('div');
      card.className = `holo-card mission-card ${done ? 'completed' : ''}`;
      card.innerHTML = `
        <div>
          <span class="mission-tag">${m.code}</span>
          <h4>${m.title}</h4>
          <p>${m.shortDesc}</p>
        </div>
        <span class="mission-badge">${done ? 'COMPLETED ✓' : 'LAUNCH →'}</span>
      `;
      card.addEventListener('click', () => startMission(m.id));
      grid.appendChild(card);
    });

    const achGrid = document.getElementById('achievements-grid');
    achGrid.innerHTML = '';
    ACHIEVEMENTS.forEach((a) => {
      const unlocked = state.achievements.includes(a.id);
      const el = document.createElement('div');
      el.className = `holo-card ach-card ${unlocked ? 'unlocked' : ''}`;
      el.innerHTML = `
        <div class="ach-icon">${a.icon}</div>
        <div>
          <strong>${a.title}</strong>
          <div style="font-size:0.82rem;color:var(--text-muted)">${a.desc}</div>
        </div>
      `;
      achGrid.appendChild(el);
    });
  }

  function startMission(id) {
    activeMission = MISSIONS.find((m) => m.id === id) || MISSIONS[0];
    simPaused = false;
    window.Scene3D.setPaused(false);
    document.getElementById('btn-sim-pause').textContent = 'PAUSE';

    document.getElementById('arena-mission-tag').textContent = activeMission.code;
    document.getElementById('arena-mission-title').textContent = activeMission.title;
    document.getElementById('arena-mission-desc').textContent = activeMission.shortDesc;
    document.getElementById('arena-equation').textContent = activeMission.equation;

    sliderValues = {};
    const wrap = document.getElementById('mission-sliders');
    wrap.innerHTML = '';

    if (activeMission.id === 5) {
      window.Scene3D.resetNetwork();
      const hint = document.createElement('p');
      hint.style.cssText = 'color:#cddcf5;font-size:0.9rem;margin-bottom:8px;';
      hint.textContent = 'Interact directly with the 3D scene: click every disconnected magenta node to restore its link.';
      wrap.appendChild(hint);
    } else {
      activeMission.sliders.forEach((sl) => {
        sliderValues[sl.key] = sl.value;
        const g = document.createElement('div');
        g.className = 'slider-group';
        g.innerHTML = `
          <label>${sl.label} <span id="ms-val-${sl.key}">${sl.value}</span></label>
          <input type="range" id="ms-${sl.key}" min="${sl.min}" max="${sl.max}" step="${sl.step}" value="${sl.value}" />
        `;
        wrap.appendChild(g);
        const inp = g.querySelector('input');
        inp.addEventListener('input', () => {
          sliderValues[sl.key] = parseFloat(inp.value);
          document.getElementById(`ms-val-${sl.key}`).textContent = parseFloat(inp.value).toFixed(sl.step < 0.1 ? 2 : 1);
          evaluateActiveMission();
        });
      });
    }

    switchView('missions');
  }

  function evaluateActiveMission() {
    const res = activeMission.evaluate(sliderValues);
    document.getElementById('arena-strength').textContent = `${res.strength}%`;
    document.getElementById('arena-strength-bar').style.width = `${res.strength}%`;
    document.getElementById('arena-lock').textContent = `${res.lock}%`;
    document.getElementById('arena-lock-bar').style.width = `${res.lock}%`;
    document.getElementById('arena-feedback').textContent = res.msg;
    document.getElementById('hud-status').textContent = res.won ? 'LOCKED' : 'TUNING';

    const btn = document.getElementById('btn-complete-mission');
    btn.classList.toggle('hidden', !res.won);
  }

  function completeActiveMission() {
    if (!state.completed.includes(activeMission.id)) {
      state.completed.push(activeMission.id);
      state.score += activeMission.targetScore;
      const achMap = { 1: 'first_link', 2: 'noise_slayer', 3: 'decay_master', 4: 'orbit_commander', 5: 'grid_savior' };
      const achId = achMap[activeMission.id];
      if (achId && !state.achievements.includes(achId)) {
        state.achievements.push(achId);
      }
      saveState();
      showToast(`+${activeMission.targetScore} PTS — ${activeMission.code} COMPLETE`);
    } else {
      showToast(`${activeMission.code} ALREADY MASTERED`);
    }

    const nextId = activeMission.id + 1;
    if (nextId <= MISSIONS.length) {
      startMission(nextId);
    } else {
      switchView('dashboard');
    }
  }

  function bindEvents() {
    // Landing buttons
    document.getElementById('btn-start-mission').addEventListener('click', () => switchView('dashboard'));
    document.getElementById('btn-explore-math').addEventListener('click', () => switchView('lab'));
    document.getElementById('btn-home').addEventListener('click', () => switchView('landing'));

    // Nav pills
    document.querySelectorAll('.nav-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.view === 'missions') startMission(activeMission.id);
        else switchView(btn.dataset.view);
      });
    });

    // Mission controls
    document.getElementById('btn-sim-pause').addEventListener('click', (e) => {
      simPaused = !simPaused;
      window.Scene3D.setPaused(simPaused);
      e.target.textContent = simPaused ? 'RESUME' : 'PAUSE';
      document.getElementById('hud-status').textContent = simPaused ? 'PAUSED' : 'ONLINE';
    });

    document.getElementById('btn-sim-restart').addEventListener('click', () => {
      startMission(activeMission.id);
      showToast('MISSION RESTARTED');
    });

    document.getElementById('btn-back-dash').addEventListener('click', () => switchView('dashboard'));
    document.getElementById('btn-complete-mission').addEventListener('click', completeActiveMission);

    // Instructions modal
    const modal = document.getElementById('modal-instructions');
    const openModal = () => modal.classList.remove('hidden');
    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btn-open-instructions').addEventListener('click', openModal);
    document.getElementById('btn-instructions-top').addEventListener('click', openModal);
    document.getElementById('btn-close-instructions').addEventListener('click', closeModal);
    document.getElementById('btn-got-it').addEventListener('click', closeModal);

    // Network node click callback
    window.Scene3D.setOnNodeRestored(() => {
      evaluateActiveMission();
      showToast('NODE RESTORED');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadState();
    window.Scene3D.init();
    window.DiffEqLab.init();
    bindEvents();
    renderDashboard();
    switchView('landing');
  });
})();
