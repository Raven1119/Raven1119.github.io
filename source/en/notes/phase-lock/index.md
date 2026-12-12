---
layout: translation
translation_of: phase-lock
title: One phase slip at the locking boundary
summary: With coupling set to one, a detuning just 1% above threshold gives a slip period of 44.32 seconds. How much can an almost stationary trace tell us about locking?
lab: true
margin_label: MODEL / 01
margin: The fourteen traces on the home page use critical damping to drive phase errors to zero. This model retains constant detuning and admits a finite phase offset or persistent slips.
---

Set the coupling strength to $K=1$ and start with zero phase difference. At a detuning of $\Delta\omega=1.01$, a 24-second record contains no complete revolution. Extend the window to 45 seconds and one appears.

## Where the two intersections meet

Let $\phi$ be the unwrapped phase difference, measured in radians, with time in seconds. Retain only the first harmonic of the coupling and take $K>0$ and $\Delta\omega\geq0$. The relative drive and the restoring term give the phase velocity

$$
\dot\phi=f(\phi)=\Delta\omega-K\sin\phi.
$$

For $\Delta\omega<K$, the horizontal line at $\Delta\omega$ intersects $K\sin\phi$ twice per cycle. At the first intersection, $\phi_s=\arcsin(\Delta\omega/K)$, the slope $f'(\phi_s)$ is negative and small perturbations decay. At $\pi-\phi_s$ the slope is positive and perturbations grow. A constant phase difference suffices for locking.

At equality the two roots coincide at $\pi/2$. The linear term vanishes. Writing $u=\phi-\pi/2$ gives $\dot u=Ku^2/2+O(u^4)$. Trajectories approaching from the left slow down. Those starting on the right move away.

## Two projections of one trajectory

The upper plot shows phase velocity over one cycle. Filled and open squares denote stable and unstable equilibria. At the threshold only a double root remains. The lower plot integrates from $\phi(0)=0$ for 24 seconds. The dots mark the same instant. The upper plot wraps phase into a single cycle, while the lower plot preserves the accumulated phase.

<!-- note-figure:phase -->

The numerical trajectory uses fourth-order Runge–Kutta integration with a fixed 0.01-second step. Independent closed-form calculations give the equilibria and the slip period.

## Time for a full turn

Once $\Delta\omega>K$, the phase velocity is strictly positive everywhere. The time to advance by $2\pi$ is the integral of the reciprocal velocity over a cycle. Centering the interval at $\pi/2$ and substituting $z=\tan((\phi-\pi/2)/2)$ gives

$$
T=\int_{-\infty}^{\infty}\frac{2\,dz}{(\Delta\omega-K)+(\Delta\omega+K)z^2}
=\frac{2\pi}{\sqrt{\Delta\omega^2-K^2}}.
$$

For fixed $K=1$, the predicted values are

| Regime | Δω | Stable phase / rad | Period / s |
| --- | ---: | ---: | ---: |
| Locked | 0.99 | 1.4293 | — |
| Double root | **1.00** | — | — |
| Slipping | 1.01 | — | 44.32 |
| Slipping | 1.25 | — | 8.38 |

Let $\varepsilon=\Delta\omega-K>0$. As it tends to zero, $T$ diverges as $\varepsilon^{-1/2}$. This divergence sets a limit on what a short record can establish. A system beyond the locking boundary may show no full turn within the observation window.

At $\Delta\omega=1.25$ the trajectory from zero should pass $2\pi$ at about 8.38 seconds and $4\pi$ at about 16.76 seconds. Discrepancies can be checked against phase wrapping, the time units and the integration step.
