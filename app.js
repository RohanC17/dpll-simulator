document.addEventListener('DOMContentLoaded', () => {
    // Canvas context map
    const canvases = {
        ref: document.getElementById('canvasRef').getContext('2d'),
        nco: document.getElementById('canvasNCO').getContext('2d'),
        phaseErr: document.getElementById('canvasPhaseErr').getContext('2d'),
        filter: document.getElementById('canvasFilter').getContext('2d')
    };

    const diagramCtx = document.getElementById('diagramCanvas').getContext('2d');

    // UI Elements
    const elements = {
        refFreq: document.getElementById('refFreq'),
        refFreqVal: document.getElementById('refFreqVal'),
        ncoFreeFreq: document.getElementById('ncoFreeFreq'),
        ncoFreeFreqVal: document.getElementById('ncoFreeFreqVal'),
        loopGain: document.getElementById('loopGain'),
        loopGainVal: document.getElementById('loopGainVal'),
        integGain: document.getElementById('integGain'),
        integGainVal: document.getElementById('integGainVal'),
        filterBW: document.getElementById('filterBW'),
        filterBWVal: document.getElementById('filterBWVal'),
        pdXOR: document.getElementById('pdXOR'),
        pdMixer: document.getElementById('pdMixer'),
        
        btnStartStop: document.getElementById('btnStartStop'),
        btnLabel: document.getElementById('btnLabel'),
        btnReset: document.getElementById('btnReset'),
        playIcon: document.getElementById('playIcon'),
        lockIndicator: document.getElementById('lockIndicator'),

        metricRefFreq: document.getElementById('metricRefFreq'),
        metricNCOFreq: document.getElementById('metricNCOFreq'),
        metricPhaseErr: document.getElementById('metricPhaseErr'),
        metricLockTime: document.getElementById('metricLockTime'),
        metricFreqErr: document.getElementById('metricFreqErr'),
        metricSamples: document.getElementById('metricSamples'),

        refFreqLabel: document.getElementById('refFreqLabel'),
        ncoFreqLabel: document.getElementById('ncoFreqLabel'),
        phaseErrLabel: document.getElementById('phaseErrLabel'),
        filterOutLabel: document.getElementById('filterOutLabel')
    };

    // App state
    let isRunning = true;
    let animationId = null;
    let lastDrawTime = performance.now();
    
    // DPLL Instance
    const dpll = new window.DPLL({
        refFreq: parseFloat(elements.refFreq.value),
        ncoFreeFreq: parseFloat(elements.ncoFreeFreq.value),
        loopGain: parseFloat(elements.loopGain.value),
        integGain: parseFloat(elements.integGain.value),
        filterBW: parseFloat(elements.filterBW.value),
        pdType: 'xor'
    });

    // Resize canvases to actual DOM size for sharp rendering
    function resizeCanvases() {
        const diagramCanvas = document.getElementById('diagramCanvas');
        diagramCanvas.width = diagramCanvas.parentElement.clientWidth;
        
        ['canvasRef', 'canvasNCO', 'canvasPhaseErr', 'canvasFilter'].forEach(id => {
            const canvas = document.getElementById(id);
            // Get computing style width, multiply by DPR
            const rect = canvas.parentElement.getBoundingClientRect();
            // Need to account for padding
            canvas.width = rect.width - 32; // 16px padding each side
            canvas.height = 100;
        });
        
        drawBlockDiagram();
    }

    window.addEventListener('resize', resizeCanvases);

    // Initial resize setup
    setTimeout(resizeCanvases, 0);

    // Event Listeners for Controls
    elements.refFreq.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        dpll.refFreq = val;
        elements.refFreqVal.textContent = val.toFixed(2) + ' Hz';
    });

    elements.ncoFreeFreq.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        dpll.ncoFreeFreq = val;
        elements.ncoFreeFreqVal.textContent = val.toFixed(2) + ' Hz';
    });

    elements.loopGain.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        dpll.Kp = val;
        elements.loopGainVal.textContent = val.toFixed(2);
    });

    elements.integGain.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        dpll.Ki = val;
        elements.integGainVal.textContent = val.toFixed(3);
    });

    elements.filterBW.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        dpll.filterBW = val;
        elements.filterBWVal.textContent = val.toFixed(2);
    });

    // PD Type Toggle
    elements.pdXOR.addEventListener('click', () => {
        elements.pdXOR.classList.add('active');
        elements.pdMixer.classList.remove('active');
        dpll.pdType = 'xor';
    });

    elements.pdMixer.addEventListener('click', () => {
        elements.pdMixer.classList.add('active');
        elements.pdXOR.classList.remove('active');
        dpll.pdType = 'mixer';
    });

    // Start/Stop
    elements.btnStartStop.addEventListener('click', () => {
        isRunning = !isRunning;
        if (isRunning) {
            elements.btnLabel.textContent = 'Pause';
            elements.playIcon.setAttribute('points', '4,2 4,14 7,14 7,2 10,2 10,14 13,14 13,2'); // Pause icon approximation, but better to just use rects.
            // Let's use SVG paths
            elements.playIcon.parentElement.innerHTML = '<rect x="4" y="3" width="3" height="10" fill="currentColor"/><rect x="9" y="3" width="3" height="10" fill="currentColor"/>';
            lastDrawTime = performance.now();
            loop(performance.now());
        } else {
            elements.btnLabel.textContent = 'Start';
            elements.playIcon.parentElement.innerHTML = '<polygon points="4,2 14,8 4,14" fill="currentColor"/>';
            cancelAnimationFrame(animationId);
        }
    });

    // Initialize pause icon state since we start running
    elements.btnLabel.textContent = 'Pause';
    elements.playIcon.parentElement.innerHTML = '<rect x="4" y="3" width="3" height="10" fill="currentColor"/><rect x="9" y="3" width="3" height="10" fill="currentColor"/>';

    // Reset
    elements.btnReset.addEventListener('click', () => {
        dpll.reset();
        // Clear canvases visually immediately
        updateUI();
        drawWaveforms();
    });

    // Drawing Functions
    function drawWaveform(ctx, canvas, data, color, yMin = -1.5, yMax = 1.5) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        if (data.length === 0) return;

        const w = canvas.width;
        const h = canvas.height;
        const mid = h / 2;
        const scaleY = h / (yMax - yMin);

        // Draw grid
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, mid);
        ctx.lineTo(w, mid);
        ctx.stroke();

        // Draw data
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';

        const stepX = w / dpll.historyLength;
        const dataStart = dpll.historyLength - data.length;
        
        for (let i = 0; i < data.length; i++) {
            const x = (dataStart + i) * stepX;
            // Map value to canvas height (invert y since canvas y goes down)
            const y = mid - (data[i] * scaleY);
            
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        
        ctx.stroke();

        // Draw glow (optional)
        ctx.shadowColor = color;
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0; // reset
    }

    function drawWaveforms() {
        const cRef = document.getElementById('canvasRef');
        drawWaveform(canvases.ref, cRef, dpll.getRefHistory(), '#6366f1', -1.2, 1.2);
        
        const cNco = document.getElementById('canvasNCO');
        drawWaveform(canvases.nco, cNco, dpll.getNCOHistory(), '#06b6d4', -1.2, 1.2);
        
        const cPhase = document.getElementById('canvasPhaseErr');
        drawWaveform(canvases.phaseErr, cPhase, dpll.getPhaseErrHistory(), '#f59e0b', -1.2, 1.2);
        
        const cFilter = document.getElementById('canvasFilter');
        drawWaveform(canvases.filter, cFilter, dpll.getFilterHistory(), '#10b981', -2.0, 2.0);
    }

    function drawBlockDiagram() {
        const canvas = document.getElementById('diagramCanvas');
        const ctx = diagramCtx;
        const w = canvas.width;
        const h = canvas.height;
        
        ctx.clearRect(0, 0, w, h);
        
        // Block dimensions
        const blockW = 120;
        const blockH = 60;
        const startY = h / 2 - blockH / 2;
        
        // Positions
        const pdX = w * 0.2;
        const filterX = w * 0.5;
        const ncoX = w * 0.8;
        
        // Colors
        const strokeColor = 'rgba(255,255,255,0.7)';
        const fillColor = '#1a1f35';
        const textColor = '#f1f5f9';
        const activeColor = dpll.isLocked ? '#10b981' : '#6366f1';

        ctx.font = '500 14px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 2;

        // Draw Blocks
        function drawBlock(x, y, text, color) {
            ctx.fillStyle = fillColor;
            ctx.strokeStyle = color;
            ctx.beginPath();
            ctx.roundRect(x - blockW/2, y, blockW, blockH, 8);
            ctx.fill();
            ctx.stroke();
            
            ctx.fillStyle = textColor;
            ctx.fillText(text, x, y + blockH/2);
        }

        drawBlock(pdX, startY, 'Phase Detector', '#6366f1');
        drawBlock(filterX, startY, 'Loop Filter (PI)', '#f59e0b');
        drawBlock(ncoX, startY, 'NCO', '#06b6d4');

        // Draw Arrows
        function drawArrow(x1, y1, x2, y2, label = '') {
            ctx.strokeStyle = strokeColor;
            ctx.fillStyle = strokeColor;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            
            // Arrowhead
            const angle = Math.atan2(y2 - y1, x2 - x1);
            ctx.beginPath();
            ctx.moveTo(x2, y2);
            ctx.lineTo(x2 - 10 * Math.cos(angle - Math.PI/6), y2 - 10 * Math.sin(angle - Math.PI/6));
            ctx.lineTo(x2 - 10 * Math.cos(angle + Math.PI/6), y2 - 10 * Math.sin(angle + Math.PI/6));
            ctx.fill();

            if (label) {
                ctx.fillStyle = 'rgba(255,255,255,0.6)';
                ctx.font = '400 12px Inter';
                // Position label above the line
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;
                ctx.fillText(label, midX, midY - 10);
            }
        }

        // Input to PD
        drawArrow(pdX - blockW, startY + blockH/2, pdX - blockW/2, startY + blockH/2, 'Ref In');
        
        // PD to Filter
        drawArrow(pdX + blockW/2, startY + blockH/2, filterX - blockW/2, startY + blockH/2, 'Error');
        
        // Filter to NCO
        drawArrow(filterX + blockW/2, startY + blockH/2, ncoX - blockW/2, startY + blockH/2, 'Control');
        
        // NCO output
        drawArrow(ncoX + blockW/2, startY + blockH/2, ncoX + blockW, startY + blockH/2, 'Out');

        // Feedback loop
        ctx.beginPath();
        ctx.strokeStyle = strokeColor;
        ctx.moveTo(ncoX + blockW/2 + 20, startY + blockH/2);
        ctx.lineTo(ncoX + blockW/2 + 20, startY + blockH + 30);
        ctx.lineTo(pdX, startY + blockH + 30);
        ctx.lineTo(pdX, startY + blockH);
        ctx.stroke();

        // Feedback arrow head
        ctx.fillStyle = strokeColor;
        ctx.beginPath();
        ctx.moveTo(pdX, startY + blockH);
        ctx.lineTo(pdX - 5, startY + blockH + 10);
        ctx.lineTo(pdX + 5, startY + blockH + 10);
        ctx.fill();
        
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillText('Feedback', filterX, startY + blockH + 20);
    }

    function updateUI() {
        // Update Labels
        elements.refFreqLabel.textContent = dpll.refFreq.toFixed(2) + ' Hz';
        elements.ncoFreqLabel.textContent = dpll.ncoFreq.toFixed(2) + ' Hz';
        elements.phaseErrLabel.textContent = dpll.currentPhaseError.toFixed(2);
        elements.filterOutLabel.textContent = dpll.currentFilterOut.toFixed(2);

        // Update Metrics
        elements.metricRefFreq.textContent = dpll.refFreq.toFixed(2);
        elements.metricNCOFreq.textContent = dpll.ncoFreq.toFixed(2);
        
        // Actual phase error representation
        let actualPhaseErr = dpll.refPhase - dpll.ncoPhase;
        actualPhaseErr = ((actualPhaseErr + Math.PI) % (2 * Math.PI)) - Math.PI;
        if (actualPhaseErr < -Math.PI) actualPhaseErr += 2 * Math.PI;
        elements.metricPhaseErr.textContent = actualPhaseErr.toFixed(2);
        
        elements.metricLockTime.textContent = dpll.lockTime !== null ? dpll.lockTime.toFixed(2) : '—';
        elements.metricFreqErr.textContent = Math.abs(dpll.refFreq - dpll.ncoFreq).toFixed(2);
        elements.metricSamples.textContent = dpll.sampleCount;

        // Update Lock Indicator
        if (dpll.isLocked) {
            elements.lockIndicator.classList.add('locked');
            elements.lockIndicator.querySelector('.status-text').textContent = 'Locked';
        } else {
            elements.lockIndicator.classList.remove('locked');
            elements.lockIndicator.querySelector('.status-text').textContent = 'Unlocked';
        }
    }

    // Main animation loop
    function loop(timestamp) {
        if (!isRunning) return;

        // Calculate how many simulation steps to run based on elapsed time
        const elapsed = timestamp - lastDrawTime;
        lastDrawTime = timestamp;

        // Simulation runs at 200 Hz. If 16ms elapsed, that's ~3.2 steps.
        // We accumulate fractional steps to maintain exact time
        // Alternatively, since it's a demo, just step a fixed amount per frame.
        // Let's run 4 steps per frame (~240 steps/sec at 60fps)
        dpll.stepN(4);

        updateUI();
        drawWaveforms();
        
        // Redraw block diagram occasionally to update lock colors if we want,
        // or just once. We'll stick to drawing once on resize unless state changes.
        // Let's redraw it to make it pulse when locked.
        if (dpll.sampleCount % 10 === 0) {
            drawBlockDiagram();
        }

        animationId = requestAnimationFrame(loop);
    }

    // Initial draw
    drawBlockDiagram();
    
    // Start loop
    lastDrawTime = performance.now();
    animationId = requestAnimationFrame(loop);
});
