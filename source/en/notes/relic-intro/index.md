---
layout: translation
translation_of: relic-intro
title: "Relic and the correspondence between electrodes and cells"
summary: Do spikes recorded on the same channel today and tomorrow come from the same cell? Identity, stimulation selectivity and long-term stability each require independent evidence.
margin_label: SCOPE
margin: One-to-one contact is a design objective. Electrode impedance, cell identity and stimulation selectivity require separate measurements.
---

One channel on a microelectrode array records a spike. If the channel records another tomorrow, did it come from the same cell? In the other direction, how certain can I be that stimulation through this electrode reaches that particular cell? Relic begins with this question of correspondence.

The name comes from the Relic chip in Cyberpunk 2077. My subject is **materials at the neural interface**. I want to use in situ electropolymerization to form material at the electrode itself, with the goal of direct, one-to-one contact between a microelectrode and a neuron. The diagram depicts the relationship I hope to verify.

## Attributing a recorded spike

Electrodes record changes in nearby potential. Geometry provides one clue to the source. Bakkum and colleagues aligned recordings from high-density arrays with morphology in cultured rat cortical neurons and Purkinje cells in acute mouse cerebellar slices. Under those conditions the axon initial segment made a large contribution to extracellular potential, and activity from a single cell left distinct waveforms at multiple electrodes. The nearest cell body alone cannot establish the source. [Bakkum et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC6420080/)

Writing raises a separate question. Histed and colleagues used calcium imaging to observe near-threshold microstimulation in visual cortex. Activated cells were sparse and distributed. The authors attributed this pattern to direct activation of neuronal processes near the electrode. This motivates a separate check of which cells respond to stimulation, even where the recording source is known. [Histed et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC2874753/)

## Current limitations and the target mapping

The diagram separates interface problems from the intended correspondence. Solid arrows indicate recording from cell to electrode. Dashed arrows indicate stimulation from electrode to cell. Material contact, identity and selective bidirectional access are research objectives.

<!-- note-figure:relic -->

## An interface that changes over time

Long-term stability has two aspects. Can we still identify the same electrode–cell pair? Does the quality of reading and writing change? A clean waveform today addresses a single time point.

Barrese and colleagues reviewed 78 silicon microelectrode arrays implanted in rhesus macaques and identified several causes of abrupt failure. In recordings without an abrupt interruption, the number of usable channels and spike amplitudes declined over time. Early increases in impedance did not track signal quality in a simple way. These chronic recordings suggest tracking material impedance separately from cellular readout and stimulation. A single impedance measurement cannot establish sustained access to a particular cell. [Barrese et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC4868924/)

| Interface problem | Research objective | Implication |
| --- | --- | --- |
| Ambiguous identity | Establish and verify direct contact between a specific electrode and cell | Traceable inputs and outputs for biological computing |
| Mixed recordings and distributed responses | Resolve the target waveform and verify stimulation selectivity | Channel-specific interpretation of feedback in neural interfaces |
| Changing contact and signal quality | Maintain identity and bidirectional signal quality across repeated observations | Distinguish interface changes from changes in cellular activity |

## What would count as evidence?

Can we identify the cell connected to a particular electrode? Can we independently establish the source of the recorded signal and the recipient of stimulation? Do these identities still agree after time has passed? One clear waveform or a single electrochemical measurement cannot answer all three.

The long-term aim is stable, high-quality access to identifiable nodes for biological computing and brain–computer interfaces. One-to-one correspondence, selectivity and sustained performance remain to be demonstrated at the cellular level and across time.
