---
title: About this project
description: What this book is, who it is for, how to use it, and what you may do with it.
written_by: human
---

## What is this?

_Fermat From Scratch_ is a project to map out the proof of [Fermat's Last Theorem](/nodes/0000/) and work through it, step by step, from first principles (or at least some workable definition of 'first principles').

Fermat's Last Theorem states that the equation a<sup>n</sup> + b<sup>n</sup> = c<sup>n</sup> has no positive integer solution for (a, b, c) when n ≥ 3. Fermat claimed the theorem around 1637, famously writing in his copy of Diophantus: "I have discovered a truly marvelous proof of this, which this margin is too narrow to contain." But it wasn't until 1995 when the first complete proof was published by Andrew Wiles and Richard Taylor.

It is intended to be entirely self-contained, meaning that it does not rely on any prerequisite knowledge or imported theorems. The result is this---frankly---_huge_ book, which spans a great deal of undergraduate and graduate mathematics before even getting into Ribet's theorem or the modularity theorem.

How huge, you ask? Certainly larger than I had assumed it would be _a priori_. At the time of writing, the text runs to around 3.7 million words (not including mathematical symbols), spread across 800 pages and grouped into 45 '[Units](/contents/)'. That makes it longer than Proust's _In Search of Lost Time_ and even Steven Erikson's _Malazan Book of the Fallen_ (though, mercifully, shorter than Robert Jordan's _The Wheel of Time_).

## Why is this?

Twenty years ago, I came across [Larry Freeman's blog](https://fermatslasttheorem.blogspot.com/) on Fermat's Last Theorem. His stated aim was to retrace the full history of the theorem, from Diophantus to Taylor-Wiles, with each blog entry being a proof that relies only on previously proved pieces. I was at school at the time and, having just watched [Simon Singh's 1996 documentary](https://simonsingh.net/books/fermats-last-theorem/fermats-last-theorem-the-tv-documentary/) about Andrew Wiles, I was fascinated by the problem and the arcane-sounding tools employed to solve it: elliptic curves, modular forms, the epsilon conjecture, the Taniyama-Shimura conjecture.

Even then I knew it would be impossible to truly understand this proof without years of advanced study, but the ambition of Larry's blog was a tantalising prospect. Ever since then I have wondered what the 'shortest path' to an end-to-end understanding of the proof would look like.

Of course, there is no shortcut, and the shortest path turns out to be a couple dozen textbook-lengths of dense mathematics that will take around a thousand hours to read once, and likely five to ten times as long to do all the exercises, and internalise the material. It is no surprise that this equates to an amount of time roughly equivalent to the contact hours of an entire undergraduate and postgraduate degree.

Before the availability of AI models powerful enough to advance the frontier of mathematics, completing such a gargantuan project would have simply been too great an undertaking for an individual.

## So is this just AI slop?

I'll let you be the judge of that. It's certainly AI, but I have worked quite hard to systematically de-slop it. Rest assured, this site is not a cheap one-shot, but has instead been built incrementally over weeks in a tight harness tuned towards completeness, correctness and expository precision.

My Claude spent close to 10 billion tokens on this, and I hope that it shows in the result! Of course there will be mistakes. Of course some of it will sound sloppy. *Of course I haven't read it all*. Yet. But this is a starting point, and my hope is that it may one day evolve into a canonical reference on the topic.

The FLT lean formalisation was used extensively in the scaffolding of this project (although it doesn't follow the lean proof exactly and takes a more didactic, educational approach). Every page of the book has gone through multiple rounds of planning, authoring, reviewing and editing by multiple agents, including rounds to improve the quality of its teaching. I understand this will never locally match a human written textbook for teaching quality. 

The tradeoff being made here is one of breadth and completeness at the expense of suffering through AI generated text. That is why every page has a badge at the top declaring whether it was AI-written or human-written (allowing for possible future human rewrites).

While I believe this tradeoff has value, it is certainly not the only way people should consider learning. I have tried to ensure that reference material is well documented through bibliographies and citations and readers are encouraged to seek primary sources wherever relevant or useful.

## How to use this book

The book is organised into around eight hundred **pages** (think 'chapters'), each about one topic, for example: [Pythagorean triples](/nodes/0002/), [Cauchy's theorem](/nodes/00A3/) or [The 3-5 switch](/nodes/000U/). These are grouped into **units** (think 'courses'): [Linear algebra](/contents/linear-algebra/), [Galois theory](/contents/galois-theory/), [Shimura curves](/contents/shimura-curves/) and so on. The early units cover undergraduate mathematics, and the later ones build the proof.

Each page consists of a preamble, a series of definitions, theorems and proofs, and ends with examples and exercises.

Where applicable, the foot of a page also gives references to Lean proofs: the names of the matching results in [Mathlib](https://github.com/leanprover-community/mathlib4) or in [Anthropic's Lean proof of the theorem](https://github.com/anthropics/fermats-last-theorem).

It's worth first having a look at the [Map](/map/) to get a sense of this book's scope, and a rough idea of its internal dependencies.

As for where to start:

- **The Beginning.** The first unit is [Elementary Number Theory](/contents/number-theory/), which leads to [Groups](/contents/groups/), [Rings](/contents/rings/) and the first step of the proof: [Fermat for exponent 3](/contents/fermat-three/).
- **Anywhere.** Depending on your mathematical background you may want to start from anywhere in the [Contents](/contents/).
- **The end.** Work backwards from the [outline of the proof](/nodes/0000/). The dependencies are clearly labelled and linked.

When you reach a step in a proof that relies on a definition or lemma from a prior page, a hover-over box with a link is provided so you can remind yourself.

Look out for the bookmark icon (<svg viewBox="0 0 16 16" width="16" height="16" style="vertical-align: -0.15em" role="img" aria-label="a ribbon"><path d="M4 2h8v12l-4-3.2L4 14z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>) next to every section heading and boxed result. This will add a reference to your bookmarks list that lets you quickly return to a location in the future. The bookmarks dropdown provides a link to copy your bookmarks to another device.

**Search** finds pages, theorems and definitions. **Copy for AI** copies a reference to a prompt to give your AI agent of choice the context to answer any questions you have about the page.

## How to contribute

I welcome direct contributions via [the GitHub repo](https://github.com/AnsBalin/fermat-from-scratch). Otherwise, use the "Report a problem" button at the bottom of any page to flag an issue (the more detail, the better!).

## Licence

The book is free to read. The text, exercises and diagrams are under the
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) licence. You may copy, share,
translate, teach from and adapt them, as long as you give credit and share your version under the
same licence. The code behind the site is under the
[MIT licence](https://opensource.org/license/mit).
