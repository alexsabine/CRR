# Citation check 3: mole_becomes_eagle.tex

Scope: ingoldattention, ingoldgen, ingoldtextility, rappaport, whitehouse, turner, levinself, snowden, knuth, bjorner, muth, harvey, durbin, kalman, levin26, batesonwarm, bateson, batesonaph, batesoncomb, doctor.

**Summary:** 2 text fixes are needed: the Levin "slower light cone" phrase (line 240) and the warm-data source (dead URL). The aphanipoiesis volume and year need fixing. DOIs and page numbers can be added to several entries (optional). Both Nora Bateson quotations are word for word.

---

## batesonwarm: FIX (bibitem; the quotation itself is word for word)
- The quotation "transcontextual information about the interrelationships that integrate a complex system" is **word for word** as given in the International Bateson Institute's *The Warm Data Booklet* (p. "Warm Data" definition panel). Search-engine snippets show the same wording on the old IBI Warm Data Labs page.
- **Problem:** the cited URL `https://batesoninstitute.org/warm-data-labs` now returns **404**. The current IBI page (`https://batesoninstitute.org/warm-data/`) uses *different* wording: "Warm Data is the relational and transcontextual information about and within the interrelationships that integrate elements of a complex system." Readers who follow a link to the current page will not find the quoted sentence.
- Bateson's own earlier essay is N. Bateson, "Warm Data", *Hacker Noon*, 28 May 2017 (she cites it this way in the Aphanipoiesis paper). That URL now redirects to the Hacker Noon homepage, so I could not check its wording.
- Corrected bibitem:
```latex
\bibitem{batesonwarm} N. Bateson, Warm data, \emph{Hacker Noon}, 28 May 2017; definition as given in International Bateson Institute, \emph{The Warm Data Booklet}, n.d.; see also \url{https://batesoninstitute.org/warm-data/} (accessed December 2026).
```
- Text (line 260): no change needed. To match the live page instead, change the quotation to "the relational and transcontextual information about and within the interrelationships that integrate elements of a complex system".
- Sources: https://www.raceforwater.org/app/uploads/2021/11/the-warm-data-booklet-general-introdcution.pdf ; https://batesoninstitute.org/warm-data/ ; https://journals.isss.org/index.php/jisss/article/download/3887/1178 (reference list)

## batesonaph: FIX (bibitem details)
- The quotation "a coalescing of unseen factors toward vitality" is **word for word** (abstract: "I introduce the word aphanipoiesis - meaning a coalescing of unseen factors toward vitality").
- The journal page gives Vol. 65, No. 1 (2021), the 65th Annual Proceedings, published 24 Feb 2022, article 3887, with no DOI. (The PDF header says "64th"; the journal page says 65th. I followed the journal page.)
```latex
\bibitem{batesonaph} N. Bateson, Aphanipoiesis, \emph{Journal of the International Society for the Systems Sciences} 65(1) (2021), Proceedings of the 65th Annual Meeting of the ISSS (published 2022), \url{https://journals.isss.org/index.php/jisss/article/view/3887}.
```
- Source: https://journals.isss.org/index.php/jisss/article/view/3887

## bateson: OK
- The details are correct: "Symmathesy--A Word in Progress", *Proceedings of the 59th Annual Meeting of the ISSS*, Berlin 2015, 1(1), published 22 Feb 2016. Optional: add `\url{https://journals.isss.org/index.php/proceedings59th/article/view/2720}`.
- Line 260 "mutual learning in context" is fair. Her definition is "an entity composed by contextual mutual learning through interaction".
- Line 166 "the difference matters because it is where the learning happens" is an interpretive paraphrase, not a quotation. It is acceptable as written. A small softening would be safer, e.g. "Nora Bateson's symmathesy carries her father's sentence into living systems: on her account, the difference matters because it is where the learning happens".
- Source: https://journals.isss.org/index.php/proceedings59th/article/view/2720

## batesoncomb: OK
- *Combining*, Triarchy Press, Axminster, 2023 (31 Oct 2023), ISBN 978-1-913743-85-7. The claim at line 274 is a fair general characterisation.
- Source: https://triarchypress.net/combining.html

## ingoldattention: OK (add pages)
- The chapter is pp. 113–153. The claim is fair: the chapter's own conclusion is "not an accumulated stock of representations but an education of attention", and it builds the argument around the cookbook and recipe example (Sperber's Mornay sauce).
```latex
\bibitem{ingoldattention} T. Ingold, From the transmission of representations to the education of attention, in H. Whitehouse (ed.), \emph{The Debated Mind: Evolutionary Psychology versus Ethnography}, Berg, Oxford, 2001, pp.~113--153.
```
- Sources: https://abdn.elsevierpure.com/en/publications/from-the-transmission-of-representations-to-the-education-of-atte ; https://lchc.ucsd.edu/MCA/Paper/ingold/ingold1.htm

## ingoldgen: OK
- Polity, Cambridge, 2023 (24 Nov 2023). The publisher's blurb contrasts generations "stacked" like sheets with generations wrapped "like fibres in a rope". The paraphrase at line 232 is fair.
- Source: https://www.wiley-vch.de/en/areas-interest/humanities-social-sciences/the-rise-and-fall-of-generation-now-978-1-5095-5661-8

## ingoldtextility: OK (add DOI)
- The details are correct. The article rejects the hylomorphic model, so the claim is fair.
```latex
\bibitem{ingoldtextility} T. Ingold, The textility of making, \emph{Cambridge Journal of Economics} 34(1) (2010) 91--102, doi:10.1093/cje/bep042.
```
- Source: https://ideas.repec.org/a/oup/cambje/v34y2010i1p91-102.html

## rappaport: OK
- *Ritual and Religion in the Making of Humanity*, CUP, 1999. Rappaport defines ritual as the performance of more or less invariant sequences of formal acts and utterances *not entirely encoded by the performers*. "Invariant order that each performer completes by taking part" is a fair gloss.

## whitehouse: OK
- *Modes of Religiosity*, AltaMira, Walnut Creek CA, 2004. The doctrinal mode is frequent and repetitive, producing teachable doctrine; the imagistic mode is rare and high-arousal, producing personal episodic memory. The claim is fair.

## turner: OK
- *The Ritual Process: Structure and Anti-Structure*, Aldine, Chicago, 1969. Liminality is central there (ch. 3). The use is fair.

## levinself: FIX (text)
- The bibitem is correct: *Frontiers in Psychology* 10 (2019) 2688. Optional DOI: `doi:10.3389/fpsyg.2019.02688`.
- **Problem:** at line 240, "A slower light cone, in Levin's phrase". Levin's phrase is the **"cognitive light cone"**, introduced in this paper. I found no instance of "slower light cone" from Levin. The text must not attribute "slower" to him. Suggested replacement:
  > What then can a parent give? Room for a growing light cone, after Levin's ``cognitive light cone'' \cite{levinself}: the conditions in which a child can become.

  If "slower" is the author's own idea (a cone that widens slowly), say so: "A slowly widening cognitive light cone, to borrow Levin's term \cite{levinself}: ...".
- Source: https://doi.org/10.3389/fpsyg.2019.02688

## doctor: OK
- Doctor, Witkowski, Solomonova, Duane, Levin, *Entropy* 24(5) (2022) 710. The author order matches Crossref. The paper links care to expanding the cognitive light cone, so the claim at line 274 is fair. Optional DOI: `doi:10.3390/e24050710`.

## levin26: OK (add DOI)
- Verified on Crossref: *Philosophies* 11(5) 161, published 9 Sep 2026.
```latex
\bibitem{levin26} M. Levin, Ingressing minds: causal, non-physical patterns in-form natural, synthetic, and hybrid embodiments, \emph{Philosophies} 11(5) (2026) 161, doi:10.3390/philosophies11050161.
```
- The use at line 258 ("a form came to us from a Platonic space") fairly describes his thesis.

## snowden: OK
- Both posts exist, by Dave Snowden: "The substrate of safety" (3 Sep 2025, https://thecynefin.co/the-substrate-of-safet/; the truncated slug is genuine) and "Wayshaping for substrate management" (28 Sep 2025, https://thecynefin.co/wayshaping-for-substrate-management/). The safety post has a heading "Manage the Substrate, not the Blueprint". The wayshaping post says "instead of walking the path, you design interventions that shape the substrate so others can walk many paths". The claim at line 205 is fair.
- Optional, more precise URLs:
```latex
\bibitem{snowden} D. Snowden, The substrate of safety, The Cynefin Co, 3 September 2025, \url{https://thecynefin.co/the-substrate-of-safet/}; Wayshaping for substrate management, 28 September 2025, \url{https://thecynefin.co/wayshaping-for-substrate-management/}.
```
- Aside: the safety post also criticises "designing our systems, protocols, and training for the average, for the centre of a Gaussian". This could also support the air-force-chair passage if wanted.

## knuth: OK
- TAOCP vol. 3, 2nd ed., Addison-Wesley, 1998. §5.1.1 is "Inversions" and §5.2.2 is "Sorting by Exchanging" (bubble sort). The section numbers match Lemma l:moves.

## bjorner: OK
- *Combinatorics of Coxeter Groups*, GTM 231, Springer, 2005 (doi:10.1007/3-540-27596-7). Calling Lemmas l:moves and l:unit standard is fair. Lemma l:s2u is elementary and is proved in the text.

## muth: OK (optional issue/DOI)
- JASA 55(290) (1960) 299–306, doi:10.1080/01621459.1960.10482064. The claim (exponential smoothing is optimal for the random walk plus noise model) is fair.

## kalman: OK (optional DOI)
- *J. Basic Engineering* 82(1) (1960) 35–45, doi:10.1115/1.3662552. Optionally add "Trans. ASME Ser. D".

## harvey: OK
- *Forecasting, Structural Time Series Models and the Kalman Filter*, CUP, 1989.

## durbin: OK
- Durbin and Koopman, 2nd ed., OUP, 2012. Ch. 2 is the local level model, which is the right chapter. I checked the claim at line 387 (at the optimal gain, the estimate's step variance equals the state variance Q) algebraically: P*²/(P*+R) = Q in steady state. It holds.
