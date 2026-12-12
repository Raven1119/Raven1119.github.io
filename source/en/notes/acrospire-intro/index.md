---
layout: translation
translation_of: acrospire-intro
title: "Acrospire and the search for better algorithms"
summary: A candidate can improve on its parent while trailing the incumbent. Three records show how source limits, route validation and selection pressure interact.
margin_label: SCOPE
margin: The final check used fresh seeds on the same 19 instances seen during optimization. Its conclusions are limited to those instances.
---

A language model can usually give a plausible account of how it sped up a solver. What matters next is whether the vehicle traveled a shorter route and which change is worth pursuing. I built Acrospire to leave an experimental record that can guide the next edit.

## Accounting for one vehicle

The first test case was the capacitated vehicle routing problem (CVRP). Every route begins and ends at the depot. Each customer must be visited exactly once and demand on each route must fit the vehicle. Only then do we compare total distance.

Put the depot at zero on a line and four customers at −2, −1, 1 and 2. Each needs one unit and a vehicle carries two. Pairing −2 with 2 and −1 with 1 gives round trips of 8 and 4, for a total of 12. Grouping by side gives two trips of 4, totaling 8. One trip to all four would exceed capacity and be ineligible. This small example illustrates the judge. The records below come from a solver run.

## Feeding the consequences back into search

The model proposes a **candidate**, an executable edit to the solver. A local process compiles and runs it on specified instances under a fixed budget. An independent judge reconstructs coverage, load and distance from the routes and instance data. Self-reported scores are excluded. Compilation errors, source limits and timeouts leave a record of the failure stage and actual expense.

Search selects parents using comparable official scores. The current accepted candidate and the global incumbent are stored separately. That allows exploration along a temporarily weaker path. Each new edit is conditioned on a parent, evaluation feedback and constraints. Three records illustrate an incumbent update, a source rejection and an improvement over a parent.

<!-- note-figure:acrospire -->

## Making the comparison interpretable

| Controlled or recorded factor | Effect on interpretation |
| --- | --- |
| Instance, initial solution and reference cost | Changing customers or the starting point changes difficulty. The frozen best-known solution (BKS) is the reference. A lower relative gap is better. |
| Random seeds | Pair runs on the same instance and seed. Separate seeds test sensitivity to luck. |
| Compute | Fix solver CPU seconds per instance. Account separately for generation calls, model usage and cumulative solve time. Short runs are for screening. |
| Aggregation and failures | Average over seeds for each instance, then weight instances equally. Record timeouts, invalid routes and generation failures separately. A missing cost cannot be entered as zero. |

For candidate 14, the mean cost over two seeds on X-n101-k25 was 27,622 against a reference of 27,591. The gap was $(27622-27591)/27591 \times 100\% \approx 0.11236\%$. The candidate trailed the baseline on that instance but became the incumbent on the aggregate across nineteen. A single attractive route plot would obscure that distinction.

## Five fresh seeds after freezing

This historical run stopped after 20 generation attempts, 17 of which reached valid source evaluation. After freezing, I tested the same 19 instances used during optimization on five fresh seeds (10001–10005). The per-instance budget was 10 or 30 solver CPU seconds. Three solvers occupied 285 slots. The instance-weighted mean gaps were 1.06985% for the incumbent, 1.34572% for hybrid genetic search (HGS) and 1.65553% for the starting solver. The incumbent gained 0.27587 percentage points over HGS, with 10 wins and 9 losses. The result is limited to these instances, budgets and seeds. Performance on unseen instances remains open.

A rejection can leave a concrete question for another iteration. The conditions under which a candidate lost are more informative than a defense of its changes. The repository lists a FrontierOR adapter as planned work. This account covers only the completed CVRP run.

The source is the perf-v1-fullset record at <code>bec113a</code>. The figure uses the evolutionary ledger for seeds 0 and 1. The final comparison uses the frozen evaluation. Repository access is required for the following records.

[Overview](https://github.com/Raven1119/Acrospire/blob/bec113a309e2148a3ed8f57e6fb9383403922d25/README.md) · [Evaluation design](https://github.com/Raven1119/Acrospire/blob/bec113a309e2148a3ed8f57e6fb9383403922d25/docs/design.md) · [Status](https://github.com/Raven1119/Acrospire/blob/bec113a309e2148a3ed8f57e6fb9383403922d25/docs/STATUS.md) · [Run report](https://github.com/Raven1119/Acrospire/blob/bec113a309e2148a3ed8f57e6fb9383403922d25/reports/perf_v1_fullset_summary.md)
