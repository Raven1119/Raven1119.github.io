---
layout: translation
translation_of: acrospire-17388
title: "After I hit the ceiling on the public instance"
summary: Two solutions picked the same 241 vertices, worth 17,388 points on paper. I followed one of them back to the start and came up 4,639 points short.
margin_label: 17388 / 242
margin: The largest prize on this input is 17,388. The tour has a travel budget of 242 units. The limits of 5, 20 and 60 seconds refer to the time the program gets to find a tour.
---

I once gave [Acrospire](/en/notes/acrospire-intro/) a task called “Keep optimizing Fischetti from the 17,388-point incumbent.”

Looking back through the log, I found seven runs on the large public instance, spread across four versions of the solver. Each run had a 60-second limit. Here are the scores in order.

**17,388　17,388　17,388　17,388　17,388　17,388　17,388**

Was there a single change worth keeping?

## The missing 4,639 points

In FrontierOR’s [Fischetti orienteering problem](https://frontieror-challenge.com/problems/fischetti1998), the large public instance gives you 500 vertices, a prize at each one and a travel time for every pair. Leave vertex 1 and get back within 242 units of travel time. You can collect each prize once. The program chooses where to go and in what order.

The tour Acrospire saved visited 241 distinct vertices. I checked it edge by edge. Of the 241 legs, 240 cost one unit each. Only the leg from 29 to 354 cost two. The tour spent exactly 242 units and collected 17,388 points.

Could I squeeze out one more point? To check, I relaxed one rule. Every selected vertex still needed two incident edges, the depot had to be included and the budget stayed the same. But now the solver could return several disconnected cycles.

Every legal tour was still available. The solver could also pick some configurations that no traveler could follow. The best prize in this larger set would give me an upper bound on the original problem.

I put all 124,750 undirected edges into an integer program. HiGHS closed the optimality gap at **17,388**. I already had a legal tour worth that much. The bounds met, settling the optimum for this input.

What caught my eye was that the solution used to establish the upper bound picked exactly the same vertices as Acrospire. I traced the edges from vertex 1 and found myself back at the depot after just 179 vertices, with 12,749 points. The missing 4,639 points sat on two separate cycles. One had 46 vertices worth 3,476 points, the other 16 worth 1,163.

<!-- note-figure:tour-17388 -->

The two solutions shared 235 of their 241 edges. The six edges I took out cost one unit apiece. So did the six I put in. The totals for travel time and prize alone couldn’t even tell me which solution I could follow.

## What five seconds revealed

Acrospire asks a language model to edit a solver, then uses the results to choose which version to build on. If a candidate had to beat the incumbent’s final score, even a solver that found the same tour in a single second would lose out.

I went back to the short runs. Here are three versions on the same large instance with the random seed fixed at 42. Each cell is a fresh launch.

| Version | 5 s | 10 s | 20 s |
| --- | ---: | ---: | ---: |
| Baseline | 17343 | 17388 | 17388 |
| NN16 | 17371 | 17388 | 17388 |
| early_milp | **17388** | 17388 | 17388 |

The first column practically wrote the conclusion for me.

> Starting the integer program earlier bought us 45 points in five seconds.

Then I read the single line that changed between the baseline and `early_milp`. It moved the first call to the integer solver forward, but only for instances with **19 to 50 vertices**.

This instance had 500.

## What if I’d kept only the rerun?

Two entries in the log matter more to me than those 45 points. Runs 9 and 10 both used `early_milp`. They had matching hashes for all four files, the same evaluation protocol and the same random seed of 0.

| Run | 5 s | 10 s | 20 s |
| --- | ---: | ---: | ---: |
| 9 | 17388 | 17388 | **17328** |
| 10 | 17388 | 17388 | **17388** |

The first row makes it look as though the program lost 60 points by running for ten extra seconds. But the columns came from independent runs. The 20-second process never inherited the tour that the 10-second process found.

I still don’t know why the two 20-second runs differed. Had I kept only the rerun, the next model reading the log would have found a persuasive story. It might have gone on tuning a branch that the large instance never executes.

When I misread one of my own experiments, I might spend an afternoon on a detour. With Acrospire, I also have to wonder how many generations of code will have inherited my mistake by the time I open the log again.

## I kept the line

On the small public instance, where the edit actually ran, the prize stayed at 287. With seed 0, end-to-end runtime fell from 13.94 to 3.17 seconds. With seed 42 it fell from 13.48 to 2.71 seconds. Each run saved about 10.77 seconds.

That was enough for me to keep the change. How much time it saves on fresh instances remains open. We never ran the planned five-seed paired comparison or the held-out tests.

I’ll keep those seven identical scores around for regression testing. They can still tell me when a future edit breaks something.

But the result that helped me choose the next starting point came from the little instance that always scored 287.

---

[Previous Acrospire note](/en/notes/acrospire-intro/) · [Run log (access required)](https://github.com/Raven1119/Acrospire/blob/d7cf7030fab92501b10c30fb387cf3214dece27b/reports/fischetti1998-from-17388/user-stop-submit/research-ledger.json) · [Change record (access required)](https://github.com/Raven1119/Acrospire/blob/d7cf7030fab92501b10c30fb387cf3214dece27b/reports/fischetti1998-from-17388/second-screening.json)
