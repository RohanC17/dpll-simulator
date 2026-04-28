/**
 * DPLL Engine — Core Digital Phase Locked Loop simulation
 *
 * Components:
 *   1. Phase Detector (XOR or Mixer type)
 *   2. Loop Filter (PI — Proportional + Integral)
 *   3. NCO (Numerically Controlled Oscillator)
 */

class DPLL {
    constructor(options = {}) {
        // Reference signal
        this.refFreq = options.refFreq || 1.0;      // Hz

        // NCO
        this.ncoFreeFreq = options.ncoFreeFreq || 0.8; // Hz (free-running)
        this.ncoPhase = 0;
        this.ncoFreq = this.ncoFreeFreq;

        // Reference phase accumulator
        this.refPhase = 0;

        // Loop filter (PI controller)
        this.Kp = options.loopGain || 0.5;           // Proportional gain
        this.Ki = options.integGain || 0.05;          // Integral gain
        this.filterBW = options.filterBW || 0.3;      // Low-pass bandwidth (alpha)
        this.integrator = 0;
        this.filterOut = 0;

        // Phase detector type
        this.pdType = options.pdType || 'xor'; // 'xor' or 'mixer'

        // Simulation
        this.sampleRate = 200;   // samples per second (simulation rate)
        this.dt = 1 / this.sampleRate;
        this.time = 0;
        this.sampleCount = 0;

        // History buffers for waveform plotting
        this.historyLength = 400;
        this.refHistory = new Float32Array(this.historyLength);
        this.ncoHistory = new Float32Array(this.historyLength);
        this.phaseErrHistory = new Float32Array(this.historyLength);
        this.filterOutHistory = new Float32Array(this.historyLength);
        this.historyIndex = 0;

        // Lock detection
        this.lockThreshold = 0.15; // radians
        this.lockCounter = 0;
        this.lockRequired = 40;    // consecutive samples
        this.isLocked = false;
        this.lockTime = null;

        // Current values (for display)
        this.currentPhaseError = 0;
        this.currentFilterOut = 0;
        this.currentRefSignal = 0;
        this.currentNCOSignal = 0;
    }

    /**
     * Reset the simulation state
     */
    reset() {
        this.ncoPhase = 0;
        this.ncoFreq = this.ncoFreeFreq;
        this.refPhase = 0;
        this.integrator = 0;
        this.filterOut = 0;
        this.time = 0;
        this.sampleCount = 0;
        this.historyIndex = 0;
        this.lockCounter = 0;
        this.isLocked = false;
        this.lockTime = null;
        this.currentPhaseError = 0;
        this.currentFilterOut = 0;
        this.currentRefSignal = 0;
        this.currentNCOSignal = 0;

        this.refHistory.fill(0);
        this.ncoHistory.fill(0);
        this.phaseErrHistory.fill(0);
        this.filterOutHistory.fill(0);
    }

    /**
     * Phase Detector — computes error between ref and NCO
     */
    phaseDetect(refSignal, ncoSignal) {
        if (this.pdType === 'xor') {
            // XOR-type: digital comparison of sign
            const refBit = refSignal >= 0 ? 1 : -1;
            const ncoBit = ncoSignal >= 0 ? 1 : -1;
            // XOR output: +1 when different, -1 when same
            return refBit * ncoBit;
        } else {
            // Mixer type: multiply signals
            return refSignal * ncoSignal;
        }
    }

    /**
     * Loop Filter — PI controller with low-pass filtering
     */
    loopFilter(phaseError) {
        // Proportional path
        const proportional = this.Kp * phaseError;

        // Integral path
        this.integrator += this.Ki * phaseError * this.dt;

        // Clamp integrator to prevent windup
        const intClamp = 5.0;
        this.integrator = Math.max(-intClamp, Math.min(intClamp, this.integrator));

        // Combine
        const raw = proportional + this.integrator;

        // Low-pass filter (exponential moving average)
        this.filterOut += this.filterBW * (raw - this.filterOut);

        return this.filterOut;
    }

    /**
     * Step the simulation forward by one sample
     */
    step() {
        // Generate reference signal (sine wave)
        const refSignal = Math.sin(2 * Math.PI * this.refFreq * this.time);

        // Generate NCO signal (sine wave)
        const ncoSignal = Math.sin(this.ncoPhase);

        // Phase detection
        const phaseError = this.phaseDetect(refSignal, ncoSignal);

        // Loop filter
        const controlSignal = this.loopFilter(phaseError);

        // Update NCO frequency: free-run + control correction
        this.ncoFreq = this.ncoFreeFreq + controlSignal;

        // Update NCO phase
        this.ncoPhase += 2 * Math.PI * this.ncoFreq * this.dt;

        // Keep NCO phase in range to prevent overflow
        if (this.ncoPhase > 1000 * Math.PI) this.ncoPhase -= 1000 * Math.PI;
        if (this.ncoPhase < -1000 * Math.PI) this.ncoPhase += 1000 * Math.PI;

        // Update reference phase
        this.refPhase += 2 * Math.PI * this.refFreq * this.dt;
        if (this.refPhase > 1000 * Math.PI) this.refPhase -= 1000 * Math.PI;

        // Compute actual phase difference for display
        let actualPhaseErr = this.refPhase - this.ncoPhase;
        // Wrap to [-pi, pi]
        actualPhaseErr = ((actualPhaseErr + Math.PI) % (2 * Math.PI)) - Math.PI;
        if (actualPhaseErr < -Math.PI) actualPhaseErr += 2 * Math.PI;

        // Lock detection
        if (Math.abs(actualPhaseErr) < this.lockThreshold) {
            this.lockCounter++;
            if (this.lockCounter >= this.lockRequired && !this.isLocked) {
                this.isLocked = true;
                this.lockTime = this.time;
            }
        } else {
            this.lockCounter = Math.max(0, this.lockCounter - 2);
            if (this.lockCounter === 0) {
                this.isLocked = false;
            }
        }

        // Store current values
        this.currentPhaseError = phaseError;
        this.currentFilterOut = controlSignal;
        this.currentRefSignal = refSignal;
        this.currentNCOSignal = ncoSignal;

        // Store in history
        const idx = this.historyIndex % this.historyLength;
        this.refHistory[idx] = refSignal;
        this.ncoHistory[idx] = ncoSignal;
        this.phaseErrHistory[idx] = phaseError;
        this.filterOutHistory[idx] = controlSignal;
        this.historyIndex++;

        // Advance time
        this.time += this.dt;
        this.sampleCount++;
    }

    /**
     * Run multiple steps at once
     */
    stepN(n) {
        for (let i = 0; i < n; i++) {
            this.step();
        }
    }

    /**
     * Get ordered history array for plotting
     */
    getHistory(buffer) {
        const len = Math.min(this.historyIndex, this.historyLength);
        const result = new Float32Array(len);
        const startIdx = this.historyIndex >= this.historyLength
            ? this.historyIndex % this.historyLength
            : 0;

        for (let i = 0; i < len; i++) {
            result[i] = buffer[(startIdx + i) % this.historyLength];
        }
        return result;
    }

    getRefHistory()      { return this.getHistory(this.refHistory); }
    getNCOHistory()      { return this.getHistory(this.ncoHistory); }
    getPhaseErrHistory() { return this.getHistory(this.phaseErrHistory); }
    getFilterHistory()   { return this.getHistory(this.filterOutHistory); }
}

// Export for use in app.js
window.DPLL = DPLL;
