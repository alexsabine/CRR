# Citation check 2 — mole_becomes_eagle.tex

Summary: 18 OK, 4 FIX (daniels, benavoli and gbateson are small bibitem changes; the Daniels and Pólya sentences need small wording changes). No fabricated sources found. No direct quotation was found to be inaccurate.

---

## daniels — FIX (bibitem detail + sentence wording)
Verified against the scanned note (DTIC AD0010203). Title "The 'Average Man'?", Technical Note WCRD 53-7, 1st Lt Gilbert S. Daniels, Aero Medical Laboratory, WADC, **December 1952**. 4,063 men (Air Force flying personnel, 1950 anthropometric survey). There were 10 sequential elimination dimensions, chosen from 131 measurements. "Approximately average" = mean ± 0.3 SD, which the note calls "the middle 30 per cent". The note says "not a single individual remaining" after all 10.

Bibitem (add month/lab for precision):
```latex
\bibitem{daniels} G. S. Daniels, \emph{The ``Average Man''?}, Technical Note WCRD 53-7, Aero Medical Laboratory, Wright Air Development Center, Wright-Patterson Air Force Base, Ohio, December 1952.
```
Problems with the text:
1. "middle third" should be "middle 30 per cent". This is Daniels's own wording; "middle third" overstates it.
2. Daniels's ten dimensions were mostly *clothing* sizing measures (stature, chest, sleeve, crotch height, waist, hip, neck, thigh, ...). He said cockpit or seat measures "would have given much the same results". The cockpit framing, the "pilots losing control" story and the "adjustable seat" remedy all come from Rose (2016), not from the note. Some critics also dispute the claim that the study *caused* adjustable seats, since adjustable seats existed before 1952. Suggested wording:
   > "...Lieutenant Gilbert Daniels measured 4{,}063 airmen on ten dimensions of the body. Taking the middle 30 per cent of each measurement as average, he found that not one of the 4{,}063 was average on all ten \cite{daniels,rose}."
   > and: "The remedy, as Todd Rose tells it, is worth remembering. The Air Force did not train pilots to fit the average; it asked for seats and controls that adjust, fitting the cockpit to the pilot \cite{rose}."
3. "Early 1950s": Rose puts the control-loss crisis in the late 1940s, and the measurements date from the 1950 survey. "Around 1950" is safer.

Sources: https://archive.org/stream/DTIC_AD0010203/DTIC_AD0010203_djvu.txt ; https://apps.dtic.mil/sti/tr/pdf/AD0010203.pdf ; https://99percentinvisible.org/episode/on-average/ ; https://www.lesswrong.com/w/lt-gilbert-s-daniels-and-the-myth-of-averages

## rose — OK
L. Todd Rose, *The End of Average*, HarperOne, 2016. Correct. (Optional: "L. T. Rose".)

## prentice — OK
JPSP 64(2) (1993) 243–256. The title is correct. The paraphrase (students privately uncomfortable with campus drinking assumed others were comfortable) is fair.

## foucault — OK
Sheridan trans., Allen Lane 1977; Bentham *Panopticon* 1791. The paraphrase (self-surveillance under unverifiable observation) is fair.

## atwood — OK
McClelland and Stewart, Toronto, 1985. The reading is interpretive and is fairly presented as such.

## gbateson — OK (page optional)
"Form, Substance and Difference" was the 19th Korzybski Memorial Lecture (9 Jan 1970), first printed in *General Semantics Bulletin* 37 (1970) and reprinted in *Steps* (Chandler 1972), Part V. The wording "a difference which makes a difference" is verbatim; Bateson writes that "the elementary unit of information—is a difference which makes a difference". "Defined information as" is fair. Optional pages: the essay starts at p. 448 in the Chandler/standard pagination, and the phrase is near p. 453–459, depending on edition, which I could not confirm, so the page is omitted. Optional fuller bibitem:
```latex
\bibitem{gbateson} G. Bateson, Form, substance and difference, \emph{General Semantics Bulletin} 37 (1970) 5--13; repr.\ in \emph{Steps to an Ecology of Mind}, Chandler, San Francisco, 1972, 448--466.
```
(Use it only if the caller is happy with page ranges that come from the table of contents. Otherwise keep the existing entry.)
Sources: https://faculty.washington.edu/jernel/521/Form.htm ; https://lchcautobio.ucsd.edu/wp-content/uploads/2017/04/gsb-37-bateson.pdf

## sorensen — OK (pages can be added)
"Position: A Roadmap to Pluralistic Alignment", ICML 2024, PMLR 235:46280–46302. The title should keep the capitalised "Position:", but the existing lower-case style is consistent with the essay. Optional:
```latex
\bibitem{sorensen} T. Sorensen et al., Position: a roadmap to pluralistic alignment, \emph{Proceedings of the 41st International Conference on Machine Learning}, PMLR 235 (2024) 46280--46302.
```
The claim (keep the spread of views, not only the mean; current alignment may reduce pluralism) is fair.
Source: https://proceedings.mlr.press/v235/sorensen24a.html

## shumailov — OK
Nature 631 (2024) 755–759, doi:10.1038/s41586-024-07566-y. The author list is correct. "Lose the tails" is fair.

## doshi — OK
Sci. Adv. 10(28) (2024) eadn5290. "Individually better and collectively more alike" is a fair summary: the stories were rated more creative and better written, and were more similar to each other.

## hegel — OK
Miller trans., OUP 1977. "Independence and Dependence of Self-Consciousness: Lordship and Bondage" covers §§178–196, so the range is correct. The paraphrase is fair: the lord depends on the bondsman, and the bondsman, through work ("formative activity"), comes to self-recognition. "Servant" is an acceptable rendering, though Miller writes "bondsman".

## durkheim — OK
Fields trans., Free Press, New York, 1995. "Collective effervescence" is correctly attributed.

## wiltermuth — OK
Psychological Science 20(1) (2009) 1–5. The experiments used walking in step and singing in synchrony, followed by economic cooperation games. The claim is fair.

## polya — OK bibitem; FIX sentence (overstatement)
Eggenberger & Pólya, ZAMM 3 (1923) 279–289 is correct; the issue is 3(4), which can be added. The text says the limit "is decided almost entirely by the first few draws". In fact the limit has a Beta distribution: early draws weigh most, but later draws still matter. Suggested wording:
> "The proportion of colours settles, but where it settles depends heavily on the first few draws, and the process never forgets its beginning \cite{polya}."

## arthur — OK
Econ. J. 99(394) (1989) 116–131. The lock-in claim is fair.

## winnicott — OK
*Playing and Reality*, Tavistock 1971. "Holding" is developed more in *Maturational Processes*, but citing this book for early holding and the facilitating environment is acceptable.

## winnicottfalse — OK
"Ego Distortion in Terms of True and False Self" (1960), in *Maturational Processes* (Hogarth/Institute of Psycho-Analysis, 1965), pp. 140–152. The paraphrase matches the paper: the mother meets the infant's spontaneous gesture or substitutes her own; the infant's compliance builds a false self; and the false self has a defensive function, hiding and protecting the true self.

## bowlby — OK
*A Secure Base*, Routledge 1988.

## landauer — OK
IBM J. Res. Dev. 5(3) (1961) 183–191. The minimum heat cost of erasure is correctly attributed.

## benavoli — FIX (minor: add issue number and DOI)
```latex
\bibitem{benavoli} A. Benavoli, L. Chisci and A. Farina, Fibonacci sequence, golden section, Kalman filter and optimal control, \emph{Signal Processing} 89(8) (2009) 1483--1488.
```
DOI 10.1016/j.sigpro.2009.02.003, per an indexer; check it before adding. The claim ("in the simplest model" the optimal gain sits at the golden section) is fair, because the paper's result is for the scalar random walk with equal process and measurement noise.
Source: https://www.bohrium.com/paper-details/fibonacci-sequence-golden-section-kalman-filter-and-optimal-control/811869760282165251-3865

## jung — OK
CW 9(i), 2nd ed., Princeton 1968. The archetype-as-such versus archetypal-image distinction is Jung's; it appears in CW 9(i), and most explicitly in "On the Nature of the Psyche", CW 8 §417. The text already marks the "average" reading as the author's lens, not Jung's, which is good. Optional: also cite CW 8.

## goodhart — OK
"Problems of monetary management: the U.K. experience", *Papers in Monetary Economics* vol. I, RBA, 1975. Applying it to the classroom is an analogy and is fine.

## huh — OK
Huh, Cheung, Wang, Isola, "Position: The Platonic Representation Hypothesis", ICML 2024, PMLR 235:20617–20642. The pages are correct. "Different models converge on one shared representation of reality" is a fair summary.
Source: https://proceedings.mlr.press/v235/huh24a.html
