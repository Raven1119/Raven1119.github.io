---
title: Measuring phase coherence across fourteen signals
layout: translation
translation_of: phase-field
summary: Follow the fourteen traces on the home page to see how phase, coherence and the lock counter produce two different readings.
---

Move the pointer into the [home page](/) signal field in SCIENCE mode. The traces converge. Move it away and they drift back to their starting positions. Fourteen phase values drive both the drawing and the readout. All signals in this figure are generated in the browser.

## Reading a phase offset

Each channel is a sine wave. The channels share their horizontal axis, amplitude, frequency and moving carrier. Each has its own phase $\phi_j$. At a given instant, changing the phase difference shifts the peaks horizontally relative to each other.

![The fourteen synthetic signals at their resting phase offsets.](/notes/phase-field/phase-drift.png)

The fine lines show individual channels. The darker line marks the seventh channel so that the eye can follow a single trace through the bundle.

## Computing the percentage

Picture each phase as a unit vector on a circle. Sum the horizontal and vertical components separately and take the length of their average. When all vectors point in the same direction, the length is one. When they are evenly spaced around the circle, their contributions cancel.

$$
R=\frac{1}{N}\left|\sum_{j=1}^{N} e^{i\phi_j}\right|,\qquad N=14.
$$

The instrument displays $100R$ to three decimal places. Rotating every vector by the same angle rotates the average without changing its length. That is how the peaks can keep moving while the percentage remains steady.

```javascript
function coherence(phases) {
  const x = phases.reduce((sum, angle) => sum + Math.cos(angle), 0);
  const y = phases.reduce((sum, angle) => sum + Math.sin(angle), 0);
  return Math.hypot(x, y) / phases.length;
}
```

## Reading the lock counter

When the pointer enters the plot, each phase follows a critically damped path toward zero. The instrument counts a channel as locked when its absolute phase drops below 0.035 radians. Coherence measures alignment among channels. The lock counter also refers to the fixed zero phase.

| Action | Observation |
| --- | --- |
| Hover over the field | Phases converge and the two readings update independently |
| Click the field | A perturbation changes the phases and their velocities |
| Leave the field | Each channel returns to its resting phase |
| Focus the plot and press Enter | Toggle the lock target from the keyboard |

## Varying the spacing

The calculator below uses uniformly spaced phases, starting at zero with a difference of $\Delta\phi$ between adjacent channels. The horizontal axis shows this spacing. The vertical axis shows $R$. Changing the number of channels redraws the curve. Changing the spacing moves the readout along it.

Start at zero spacing and press STEP to increase it. Two channels nearly cancel at a spacing of $\pi$. With more channels the first cancellation occurs at a smaller spacing. All readings here follow from the displayed calculation.
