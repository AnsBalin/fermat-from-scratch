# Interactive prototypes

Standalone, single-file HTML prototypes of the course's first interactives. Open any file
directly in a browser: no build step, no server. They share the visual language set out in
`docs/style-guide.md` §7-8 (STIX Two Text with a serif fallback stack, the Okabe-Ito based
palette, light and dark themes via `prefers-color-scheme` plus a toggle).

| File | Registered name | Used by |
| --- | --- | --- |
| `elliptic-group-law.html` | `group-law` | the group law node(s) in `elliptic-curves` |
| `fundamental-domain.html` | `fundamental-domain` | SL₂(ℤ) action, Γ₀(N), modular curves |
| `frey-curve.html` | `frey-curve` | "The Frey curve" (see `docs/examples/sample-node-frey-curve.mdx`) |

## What each one does

**`elliptic-group-law.html`**. The real curve y² = x³ + ax + b with sliders for a and b. Two
points P (circle) and Q (square) can be dragged along the curve, or focused and moved with the arrow
keys (Shift for bigger steps). It draws the chord (or tangent when Q = P), the third intersection R
and P + Q, and handles the vertical-line case P + Q = O. It shows Δ = −16(4a³ + 27b²) and warns
when the curve is singular. "Show over 𝔽ₚ" adds a p × p grid of the points of the curve with a, b
rounded and reduced mod p; choose P and Q by click or keyboard to see P + Q and the points of the line
through them, plus #E(𝔽ₚ) with a Hasse-bound check.

**`fundamental-domain.html`**. The upper half-plane with the standard fundamental domain F of
SL₂(ℤ) and about 2,500 of its images, two-coloured (the colouring is the homomorphism
PSL₂(ℤ) → ℤ/2 sending S and T to 1, so neighbours always differ). Hovering, clicking or moving a
keyboard cursor identifies the tile γF under it, prints γ, a word for γ in S and T, and the images of
the corners. A matrix entry box shows γF for any γ of determinant 1. "Show Γ₀(N)" (2 ≤ N ≤ 13)
shades a connected union of [SL₂(ℤ) : Γ₀(N)] tiles, one per right coset (cosets are classified by the
bottom row (c : d) ∈ ℙ¹(ℤ/N)), and prints the index.

**`frey-curve.html`**. Inputs a, b, c, p as integers of any size. If aᵖ + bᵖ ≠ cᵖ (always, in
practice) it says so and uses the triple (aᵖ, bᵖ, aᵖ + bᵖ). With BigInt throughout it computes
Δ = 16(ABC)², c₄, the integral model Y² + XY = X³ + ((B − 1 − A)/4)X² − (AB/16)X when it has integer
coefficients, its discriminant 2⁻⁸(ABC)², the factorisations (trial division, then Miller-Rabin and
Pollard-Brent rho with an iteration budget), the reduction type at each bad prime, the conductor
when semistable, and whether p divides each v_ℓ(Δ_min). A "Normalise" button applies the
permutation and sign changes of the node's Exercise 2. The plot shows the curve rescaled by
s = max(|aᵖ|, |bᵖ|). KaTeX from jsDelivr typesets a few formulas if it loads within 3 s; otherwise
the Unicode fallback stays.

## Structure of each file

Each file has one `<script type="module">`. Its first part, between the markers
`// ==== MATH START ====` and `// ==== MATH END ====`, contains only pure functions with no DOM
access (group law over ℝ and 𝔽ₚ, Möbius maps, reduction to F, coset keys, BigInt invariants,
factorisation, reduction types). Everything after the marker is UI. The only network dependency is
optional (fonts and KaTeX); the maths and drawing are plain JS and SVG.

Accessibility built in: every control is reachable by keyboard with a visible focus ring; draggable
things are also keyboard-movable; meaning is never carried by colour alone (shapes: circle P,
square Q, hollow circle R, diamond P + Q); results are announced in an `aria-live="polite"`
region; there is no animation, so `prefers-reduced-motion` is respected by construction; each
figure has a `<details>` text description, which the node's own text alternative should match.

## Tests run on these files

They were checked as follows (the scripts are not in the repo):

- `node --check` on each extracted module script.
- Unit tests on the MATH sections: points of P + Q, 2P and R lie on the curve; associativity over ℝ
  (numerically) and over 𝔽₁₇, 𝔽₉₇, 𝔽₅ (closure, commutativity, random associativity triples);
  #E(𝔽₁₇) = 19 for y² = x³ + 2x + 2; Hasse bound; S² = (ST)³ = ±I; 2,000 random points reduce into F
  with g(w) = z and the word multiplying back to g; geodesics are arcs of circles orthogonal to ℝ;
  the Γ₀(N) domains have exactly N∏(1 + 1/ℓ) tiles in distinct cosets for N = 2..13; Δ = 16(ABC)²,
  c₄ = 16(A² + AB + B²), Δ′ = 2⁻⁸(ABC)² and c₄′ = A² + AB + B² on 200 random normalised pairs; the
  node's worked examples (3⁵ + 2⁵ gives conductor 330 and exponents 2, 10, 4, 2; the toy model
  Y² + XY = X³ + 7X² − 6X has Δ = 44100, c₄ = 1129).
- A jsdom smoke test that drives sliders, keys and buttons in each page with no runtime errors.

When these become islands, port the tests to the site's test runner (Vitest).

## Becoming React islands in the Astro site

Node bodies mount an interactive with `<Interactive name="frey-curve" />`. The plan:

1. **Move the maths out.** Copy each MATH section into `site/src/interactives/<name>/math.ts`
   (typed, exported, unchanged in behaviour) and move the unit tests next to it.
2. **Port the UI to a component** `site/src/interactives/<name>/Widget.tsx`. Keep SVG as the
   rendering layer, state in `useState`/`useReducer`, and the pointer and keyboard handlers as
   they are. Theme colours come from the site's CSS custom properties (same names as here:
   `--ink`, `--paper`, `--blue`, `--verm`, `--green`, ...), so the islands follow the site's theme.
3. **Register it** in `site/src/interactives/registry.ts`:
   `export const registry = { "group-law": lazy(() => import("./group-law/Widget")), ... }`.
4. **`<Interactive>`** (`site/src/components/Interactive.astro`) looks the name up and renders
   `<Island client:visible />`, so the code loads only when scrolled into view. Server-side it
   renders a placeholder with the figure's title and a link to the node's text alternative, so the
   page reads correctly without JavaScript. An unknown name fails the build.
5. **Props.** Islands accept optional props for presets, e.g.
   `<Interactive name="frey-curve" a="3" b="2" c="3" p="5" />` or
   `<Interactive name="fundamental-domain" level="11" />`; the MDX component passes them through.
6. **Typography.** KaTeX is already on the site, so the island uses the site's KaTeX instead of the
   CDN import, and fonts come from the site's self-hosted STIX Two Text.
