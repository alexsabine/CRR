# Citation check 1: mole_becomes_eagle.tex

I checked bibliographic details against Crossref, arXiv, PMLR and the publishers' pages. The Blake texts are checked against Erdman's text as hosted by ASU Libraries (blake.lib.asu.edu, "The Complete Poetry and Prose of William Blake", with E-page and plate/line tags). blakearchive.org and erdman.blakearchive.org returned 503 or reset the connection during the check.

Summary: **3 FIX** (seth, milinkovic, blake) and **2 wording suggestions** (kleiner, momeni). Two Blake quotations differ from Erdman in punctuation (Jerusalem 55, Auguries). Everything else is OK.

---

## Bibliography

### blake — FIX (dates/plates)
"Eternity" is a Notebook poem of c. 1793 (Erdman E470), not c. 1803. "Auguries of Innocence" is in the Pickering Manuscript, c. 1803 (E490–91). The Proverbs of Hell are on MHH plate 8 (E36–37), and "Opposition is true Friendship" is on MHH plate 20 (E42). That line is cited via sabine1, so adding plate 20 is optional.
```latex
\bibitem{blake} W. Blake, \emph{The Marriage of Heaven and Hell} (c.~1790--93), plates 8 (Proverbs of Hell) and 20; ``Eternity'' (Notebook, c.~1793); ``Auguries of Innocence'' (Pickering Manuscript, c.~1803); \emph{Jerusalem} (1804--c.~1820), plates 10, 55 and 77; annotations to Sir Joshua Reynolds's \emph{Discourses} (c.~1798--1809). Texts from D. V. Erdman (ed.), \emph{The Complete Poetry and Prose of William Blake}, rev.\ ed., Anchor, 1988.
```

### zgl — OK
Crossref doi:10.1177/10597123241269740 matches: Adaptive Behavior 33(1) (2025) 25–54, online 19 Aug 2024. arXiv:2401.05375 is correct. You could add the DOI. Claim: bubble sort with each element acting for itself, and the delayed-gratification score comes from their code. Fair. https://api.crossref.org/works/10.1177/10597123241269740, https://arxiv.org/abs/2401.05375

### hinton22 — OK
arXiv:2212.13345 has a single version (v1, 27 Dec 2022). Section 9 is titled "Mortal Computation" (pp. 12–13). Claim: Section 9 says the knowledge is "immortal" when weights run on any copy of the hardware, and it trades energy for that. Learned parameters "are only useful for that specific hardware instance, so the computation they perform is mortal: it dies with the hardware". Knowledge is transferred by distillation. Weight-sharing gives "a much higher bandwidth way to share knowledge than distillation". All match the paper's paraphrase. https://arxiv.org/pdf/2212.13345

### distill — OK
arXiv:1503.02531 is correct. Hinton cites it as NIPS 2014 Deep Learning Workshop, and the arXiv form is standard. Claim: Hinton names distillation in Section 9. Fair.

### romanes — OK
Romanes Lecture, Sheldonian Theatre, Oxford, 19 Feb 2024, title correct. Claim: the official abstract says identical digital copies "share what they learn by averaging their weight changes", and it concludes that digital computation is probably better at acquiring knowledge. Fair. You could add a URL. https://www.ox.ac.uk/news/2024-02-20-romanes-lecture-godfather-ai-speaks-about-risks-artificial-intelligence

### ororbia — OK
arXiv:2311.09589 is correct (v2, Feb 2024). No journal reference is listed. Claim: the abstract says the framework is "underwritten by the free energy principle". Fair. https://arxiv.org/abs/2311.09589

### kleiner — OK (bib); claim wording SUGGEST
arXiv:2403.03925 has only v1 (6 Mar 2024) and no journal reference.
- Definition 1 is accurate: "A computation c ∈ C is immortal iff there is a class of reference computations c_ref ⊂ C such that c is a concatenation and combination of these reference computations. A computation c is mortal iff it is not". "Joining a fixed set of reference computations" is a fair paraphrase.
- The line-97 claim that "the word *copy* carries two meanings, and Kleiner's paper separates them" is not quite what Kleiner does. In footnote 2 he separates two *readings of Hinton's mortal computation*:
  - an **epistemic** reading: a Turing computation not known in its entirety to an outside programmer;
  - an **ontic** reading: one that transcends Turing constraints, with the hardware partly unknown to the computation itself.

  The paper's weak and strong senses map onto these roughly. Suggested rewording: "...Kleiner's paper separates two readings of Hinton's idea, an epistemic and an ontic one \cite{kleiner}. In a weak sense..."

https://arxiv.org/pdf/2403.03925

### seth — FIX
Crossref shows volume 49 (2026), article e315. It was published online 21 Apr 2025.
```latex
\bibitem{seth} A. K. Seth, Conscious artificial intelligence and biological naturalism, \emph{Behavioral and Brain Sciences} 49 (2026) e315, doi:10.1017/S0140525X25000032.
```
Claim: this is the target article for the hohwy and friston26 replies. Fair. https://api.crossref.org/works/10.1017/S0140525X25000032

### hohwy — OK
Crossref matches: J. Hohwy, BBS 49 (2026) e339, title exact. Claim: the reply turns on mortal computation, as the title shows. Fair.

### friston26 — OK
Crossref matches: "Karl John Friston", BBS 49 (2026) e336, title exact. Claim fair.

### milinkovic — FIX
Crossref shows vol. 181, article 106524, dated Feb 2026.
```latex
\bibitem{milinkovic} B. Milinkovic and J. Aru, On biological and artificial consciousness: a case for biological computationalism, \emph{Neuroscience \& Biobehavioral Reviews} 181 (2026) 106524, doi:10.1016/j.neubiorev.2025.106524.
```
Claim: they argue for "biological computationalism", in which the computation is inseparable from the physical substrate. Fair. https://api.crossref.org/works/10.1016/j.neubiorev.2025.106524

### momeni — OK (bib); claim wording SUGGEST
Nature 645 (2025) 53–61 is correct (issue 8079). You could add doi:10.1038/s41586-025-09384-2. The review frames the issue as "hardware copy-to-copy variations, drift, and noise", which a training method must be robust to or cheaply compensate for. It also says in-situ systems are "harder to replicate". It does not state flatly that trained models "do not transfer between two copies of the same device". Suggested rewording: "...physical neural networks trained in place must contend with copy-to-copy variation between nominally identical devices, which is mortality met as a nuisance \cite{momeni}." https://arxiv.org/abs/2406.03372 (preprint), https://doi.org/10.1038/s41586-025-09384-2

### levistrauss — OK
*Le Cru et le cuit* (1964); trans. John and Doreen Weightman, Harper & Row, 1969; the passage is in the Overture. The paper paraphrases without quotation marks, so no verbatim issue. The translation reads "not how men think in myths, but how myths operate in men's minds without their being aware of the fact". Fair.

### stanley — OK
Eur. J. Combin. 5(4) (1984) 359–372. doi:10.1016/S0195-6698(84)80039-6. Claim: Stanley counts reduced words of w0 as staircase standard Young tableaux. Fair.

### edelman — OK
Adv. Math. 63(1) (1987) 42–99. doi:10.1016/0001-8708(87)90063-6. Claim: bijective proof. Fair.

### ahrv — OK
Adv. Math. 215(2) (2007) 839–868. DOI correct. Claim: uniform reduced words of w0 are "random sorting networks", and the paper uses its symmetries. Fair.

### haraway88 — OK
Feminist Studies 14(3) (1988) 575–599. doi:10.2307/3178066. "God trick" is Haraway's phrase ("the god trick of seeing everything from nowhere"). Fair.

### frankle — OK
PMLR 119 (2020) 3259–3269, authors correct. Claim: linear interpolation works only for networks that share an early training trajectory and are stable to SGD noise. Fair. https://proceedings.mlr.press/v119/frankle20a.html

### rebasin — OK
Ainsworth, Hayase, Srinivasa, ICLR 2023, title correct. Claim: units must be permutation-matched first, and the merge is zero-barrier only in some settings (wide models), so "partial" is fair.

### molenaar — OK
Measurement: Interdisciplinary Research and Perspectives 2(4) (2004) 201–218. doi:10.1207/s15366359mea0204_1. Claim fair.

### thelen — OK
MIT Press 1994. Claim fair.

### marcus — OK
Monographs SRCD 57(4), 1992 (Serial No. 228). doi:10.2307/1166115. The six authors are correct. Clahsen is a commentator, not an author. You could add "Serial No.~228". Claim: they document U-shaped overregularisation. Fair. The point about it disappearing under averaging is the author's own inference.

---

## Blake quotations (Erdman text, ASU)

| Where | Paper | Erdman | Status |
|---|---|---|---|
| Opening epigraph | "To Generalize is to be an Idiot. To Particularize is the Alone Distinction of Merit." | "To Generalize is to be an Idiot To Particularize is the Alone Distinction of Merit--" (Ann. Reynolds, p. xcvii; E641) | Wording OK. Erdman has **no full stop** after "Idiot". To keep Blake's punctuation, drop the "." (or accept it as editorial). |
| §1 | "What is now proved was once, only imagin'd." | identical (MHH 8; E36) | OK |
| §2 | "The cistern contains: the fountain overflows." | "The cistern contains: the fountain overflows" (MHH 8; E36) | OK (final stop added; harmless) |
| §3 | "Art & Science cannot exist but in minutely organized Particulars" | identical (J55.62; E205) | OK |
| §4 | "Joy & Woe are woven fine, / A Clothing for the soul divine." | "Joy & Woe are woven fine / A Clothing for the soul divine" (Auguries 59–60; E491) | **Remove comma after "fine"** to match Erdman. "soul" is lower-case in Erdman, which matches the paper. |
| §5 | "He who binds to himself a joy / Does the winged life destroy" | identical (Notebook "Eternity" 1–2; E470) | OK. The "Several Questions Answerd" version reads "Doth"; the paper rightly follows "Eternity". |
| §6 | "I must Create a System, or be enslav'd by another Mans" | identical (J10.20; E153) | OK, plate 10 correct |
| §7 | "Every thing possible to be believ'd is an image of truth." | identical (MHH 8; E37) | OK |
| Conclusion | "He who would do good to another must do it in Minute Particulars." | "He who would do good to another**,** must do it in Minute Particulars" (J55.60; E205) | **Restore comma after "another"**. Plate 55 correct. |
| Golden string | "I give you the end of a golden string, / Only wind it into a ball: / It will lead you in at Heavens gate, / Built in Jerusalems wall." | identical (J77, "To the Christians"; E231) | OK, plate 77 correct |
| §8 text | "Opposition is true Friendship" | "Opposition is true Friendship." (MHH 20; E42) | OK (cited via sabine1; MHH plate 20) |

Sources: https://blake.lib.asu.edu/html/jerusalem.html, https://blake.lib.asu.edu/html/marriage_of_heaven_and_hell.html, https://blake.lib.asu.edu/html/songs_and_ballads.html, https://blake.lib.asu.edu/html/Marginalia/M_reynolds.htm
