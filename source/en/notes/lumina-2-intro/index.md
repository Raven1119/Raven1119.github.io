---
layout: translation
translation_of: lumina-2-intro
title: "Lumina 2.0 and the continuity of experience"
summary: The same conversation can supply a memory or trigger a task. The paths diverge at Mind. Only the execution path must return an artifact that can be checked.
margin_label: SCOPE
margin: The diagram follows the plugin wiring at a6b06bf. The dialogue is illustrative. The multi-turn checks did not measure long-term recall accuracy.
---

On Monday we work on a plot. I propose changing the horizontal axis from seconds to minutes. Lumina agrees that minutes would be easier to read. On Thursday I ask what we decided. I want her to answer “minutes” and say when and how we reached that decision. If she cannot find the exchange, I would prefer a question.

This was the starting point for Lumina 2.0. I want a digital individual who can work alongside me and develop interests of her own. Shared experiences should gradually affect how she speaks and what she cares about. That requires a path from a past exchange into a new conversation.

## How one message reaches different recipients

The **kernel** handles mechanisms shared across plugins. It connects declared services and events, delivers messages to inboxes and appends execution records. A service call waits for a result. An event tells other modules that something happened. The dialogue plugin can record what was said while the execution plugin continues its own task.

| Module | Role in the plot example |
| --- | --- |
| Mind | Decides whether there is enough evidence to answer the units question. Can delegate an edit. |
| Context assembly | Selects the material available on each turn. Recent quotes, retrieved memories, current personality and task state have distinct sources. |
| Recent and long-term memory | The hippocampus keeps recent, unprocessed messages. Long-term memory connects experiences to concepts for retrieval. |
| Execution | Takes a goal, context and acceptance criteria. Uses tools in a separate task and returns artifacts, status and a report for review. |

## Conversation and delegation

Both paths begin with the same plot. One asks about a prior exchange. The other requires a new file. Only the second enters Execution. Submitting a task and verifying the result are separate events.

<!-- note-figure:lumina -->

## What supports an answer days later?

A model can read only a limited amount of text per turn. I think of **context** as the material on the desk for one invocation. Mind assembles it afresh. Recent messages preserve who said what and in which order. For older exchanges, the long-term memory plugin retrieves passages using the current clues. Mind can also initiate recall and follow references back to the original wording. Consolidation, retrieval and retelling can each fail independently.

“I want to switch to minutes” and “I changed the plot to minutes” are close in wording but support different conclusions. One is a proposal. The other needs an artifact. Even the right passage can mislead if the speaker is misidentified. This is why I preserve the source of a memory.

## Limits of the evidence

Task delegation, reporting and verification have run end to end. Recent and long-term recall are connected to Mind. The personality plugin supplies mutable traits, intentions and relevant experiences. The last everyday conversation comparison met its conversational goals across two exchanges, with some stale topics and unsolicited advice. It did not measure memory accuracy. Attribution and details still need checking against the source.

What I most want to observe over time is whether a real shared experience changes what Lumina later chooses to do, with evidence that remains traceable after a delay.

The account follows revision <code>a6b06bf</code>. The kernel specification defines module boundaries, the roadmap records milestones and open issues, and decision D183 describes the dialogue checks. Repository access is required for these records.

[Kernel specification](https://github.com/Raven1119/Lumina-2.0/blob/a6b06bf010921239813655f76786680e31eec87b/docs/KERNEL_SPEC.md) · [Roadmap](https://github.com/Raven1119/Lumina-2.0/blob/a6b06bf010921239813655f76786680e31eec87b/docs/ROADMAP.md) · [Decision log](https://github.com/Raven1119/Lumina-2.0/blob/a6b06bf010921239813655f76786680e31eec87b/docs/DECISIONS.md)
