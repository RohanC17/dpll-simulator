# Digital Phase Locked Loop (DPLL) Simulator

An interactive web-based simulator for a Digital Phase Locked Loop circuit, built with Vanilla JavaScript, HTML5 Canvas, and modern CSS.

## Overview

A Phase Locked Loop (PLL) is a control system that generates an output signal whose phase is related to the phase of an input reference signal. This project simulates a digital implementation of a PLL with real-time waveform visualizations and live parameter controls.

## Features

- **Real-time Waveform Visualization:** Monitor the Reference Input, NCO Output, Phase Error, and Loop Filter outputs simultaneously on interactive canvases.
- **Dynamic Block Diagram:** A visual representation of the DPLL architecture that highlights the feedback loop when locked.
- **Live Parameter Controls:**
  - **Reference Frequency:** Adjust the target frequency.
  - **NCO Free-Run Frequency:** Set the natural resting frequency of the oscillator.
  - **Loop Gain ($K_p$) & Integrator Gain ($K_i$):** Tune the Proportional-Integral (PI) loop filter.
  - **Filter Bandwidth:** Control the low-pass filtering effect.
  - **Phase Detector Type:** Switch between an XOR-based phase detector and a Mixer (multiplier) type.
- **Live Metrics:** View lock status, precise lock time, current frequency errors, and phase differences in real-time.

## Architecture

The simulator is composed of three main components:
1. **Phase Detector (PD):** Computes the phase difference between the Reference signal and the NCO feedback signal.
2. **Loop Filter:** A Proportional-Integral (PI) controller with a low-pass filter to smooth the phase error into a stable control voltage.
3. **Numerically Controlled Oscillator (NCO):** Adjusts its frequency based on the control voltage from the loop filter to match the reference signal.

## How to Run

Since this is built with standard web technologies, no build steps or dependencies are required.

1. Clone or download this repository.
2. Open `index.html` in any modern web browser.
3. Use the sliders to adjust the parameters and observe how the system acquires phase lock!

## Files

- `index.html` - The main UI structure and layout.
- `style.css` - Modern styling, dark theme, and responsive grid system.
- `dpll.js` - The core mathematical engine simulating the DPLL components.
- `app.js` - UI wiring, canvas rendering, and the main animation loop.

## License

This project is open-source and available for educational and experimental use.
