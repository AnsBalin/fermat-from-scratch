// The components available to every node body (see CONTRACT.md, "MDX components").
import Ref from './Ref.astro';
import Cite from './Cite.astro';
import Exercise from './Exercise.astro';
import Solution from './Solution.astro';
import Hint from './Hint.astro';
import Figure from './Figure.astro';
import Diagram from './Diagram.astro';
import Interactive from './Interactive.astro';
import Aside from './Aside.astro';
import Theorem from './Theorem.astro';
import Definition from './Definition.astro';
import Proof from './Proof.astro';
import Notation from './Notation.astro';
// Used by content/history.mdx only; the checker does not allow them in the pages of the book.
import Picture from './Picture.astro';
import Pictures from './Pictures.astro';
import Unit from './Unit.astro';

export const mdxComponents = {
  Ref,
  Cite,
  Exercise,
  Solution,
  Hint,
  Figure,
  Diagram,
  Interactive,
  Aside,
  Theorem,
  Definition,
  Proof,
  Notation,
  Picture,
  Pictures,
  Unit,
};
