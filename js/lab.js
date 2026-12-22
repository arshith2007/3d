/* ==========================================================
   SIGNALVERSE 3D — Differential Equation Laboratory
   Interactive Chart.js plotting linked to MathEngine solvers
   ========================================================== */

window.DiffEqLab = (function () {
  let chart = null;
  let activeModel = 'decay';

  const els = {};

  function init() {
    els.amp = document.getElementById('lab-amp');
    els.freq = document.getElementById('lab-freq');
    els.damp = document.getElementById('lab-damp');
    els.att = document.getElementById('lab-att');
    els.time = document.getElementById('lab-time');

    els.valAmp = document.getElementById('val-amp');
    els.valFreq = document.getElementById('val-freq');
    els.valDamp = document.getElementById('val-damp');
    els.valAtt = document.getElementById('val-att');
    els.valTime = document.getElementById('val-time');

    els.eq = document.getElementById('lab-equation');
    els.sol = document.getElementById('lab-solution');
    els.final = document.getElementById('readout-final');
    els.peak = document.getElementById('readout-peak');
    els.metric = document.getElementById('readout-metric');
    els.regime = document.getElementById('readout-regime');

    const ctx = document.getElementById('lab-chart').getContext('2d');
    chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: 'Signal Response S(t) / y(t)',
            data: [],
            borderColor: '#00f0ff',
            backgroundColor: 'rgba(0, 240, 255, 0.14)',
            borderWidth: 2.5,
            pointRadius: 0,
            fill: true,
            tension: 0.25
          },
          {
            label: 'Input I(t)',
            data: [],
            borderColor: '#ff2ebd',
            borderDash: [5, 5],
            borderWidth: 1.6,
            pointRadius: 0,
            fill: false,
            tension: 0.25,
            hidden: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 150 },
        plugins: {
          legend: {
            labels: { color: '#cddcf5', font: { family: 'Rajdhani', size: 13 } }
          }
        },
        scales: {
          x: {
            title: { display: true, text: 'Time (t) [s]', color: '#8ea4cc' },
            ticks: { color: '#8ea4cc', maxTicksLimit: 10 },
            grid: { color: 'rgba(255,255,255,0.06)' }
          },
          y: {
            title: { display: true, text: 'Signal Amplitude', color: '#8ea4cc' },
            ticks: { color: '#8ea4cc' },
            grid: { color: 'rgba(255,255,255,0.06)' }
          }
        }
      }
    });

    // Model tabs
    document.querySelectorAll('#lab-model-tabs .model-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#lab-model-tabs .model-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeModel = btn.dataset.model;
        update();
      });
    });

    // Sliders
    [els.amp, els.freq, els.damp, els.att, els.time].forEach((input) => {
      input.addEventListener('input', update);
    });

    document.getElementById('btn-lab-reset').addEventListener('click', () => {
      els.amp.value = 5;
      els.freq.value = 3;
      els.damp.value = 0.4;
      els.att.value = 0.35;
      els.time.value = 10;
      update();
    });

    update();
  }

  function update() {
    const A = parseFloat(els.amp.value);
    const omega = parseFloat(els.freq.value);
    const beta = parseFloat(els.damp.value);
    const k = parseFloat(els.att.value);
    const T = parseFloat(els.time.value);

    els.valAmp.textContent = A.toFixed(1);
    els.valFreq.textContent = omega.toFixed(1);
    els.valDamp.textContent = beta.toFixed(2);
    els.valAtt.textContent = k.toFixed(2);
    els.valTime.textContent = T.toFixed(0);

    let res;
    if (activeModel === 'decay') {
      res = window.MathEngine.solveDecay({ A, k, T });
    } else if (activeModel === 'harmonic') {
      res = window.MathEngine.solveHarmonic({ A, omega, T });
    } else if (activeModel === 'damped') {
      res = window.MathEngine.solveDamped({ A, omega, beta, T });
    } else {
      res = window.MathEngine.solveForced({ A, omega, k, T });
    }

    els.eq.textContent = res.equation;
    els.sol.textContent = res.solution;
    els.final.textContent = res.finalVal.toFixed(2);
    els.peak.textContent = res.peak.toFixed(2);
    els.metric.textContent = res.metricLabel;
    els.regime.textContent = res.regime;

    chart.data.labels = res.t;
    chart.data.datasets[0].data = res.y;

    if (res.input) {
      chart.data.datasets[1].data = res.input;
      chart.data.datasets[1].hidden = false;
    } else {
      chart.data.datasets[1].hidden = true;
    }

    chart.update();
  }

  return { init, update };
})();
