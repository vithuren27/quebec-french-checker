# Open questions: research notes for counsel

Date: 2026-12-15 · Rules version: 0.1.0 · Status: **draft, not legal advice**

These notes answer, as far as public sources allow, the four questions that blocked the rule set. They are written for the lawyer who will sign off the rules.

**How this was researched.** Web searches of law-firm commentary, Éducaloi, the CFIB and an OQLF document. The official sites (LégisQuébec, oqlf.gouv.qc.ca, Données Québec, open.canada.ca) could not be opened from the environment this was built in, so **no statute or regulation text is quoted from the official source**. Where wording appears below, it came from search results or summaries. Every point must be checked against the official consolidation before launch.

| # | Question | Status | Confidence |
|---|---|---|---|
| OQ-1 | Which regulation sets "markedly predominant"? | Partly answered | Medium |
| OQ-2 | Exact exception list for product inscriptions | Partly answered | Medium-low |
| OQ-3 | Website rule: product pages vs general marketing | Partly answered | Medium |
| OQ-4 | Reusing OQLF terminology, and the licence | Answered, pending confirmation | Medium-high |

---

## OQ-1. Which regulation sets the markedly-predominant threshold?

**Answer.** The separate *Regulation defining the scope of the expression "markedly predominant"* (CQLR c. C-11, r. 11) was **repealed by O.C. 1000-2024**, published in the *Gazette officielle* on 2024-06-26 and in force **2025-06-01**. The test now sits in the *Regulation respecting the language of commerce and business* (CQLR c. C-11, r. 9). This explains the 2024 Gazette item you found.

**The current test, from secondary sources:**

- French is markedly predominant when the French text has a **much greater visual impact** than the other-language text.
- In the **same visual field**, the **space given to French text is at least twice** the space given to the other-language text.
- Business hours, phone numbers, addresses, numbers and percentages are **left out** of the calculation (Fasken lists these; confirm the full list).
- The final regulation adds a rule for **dynamic signage** (screens that alternate languages). Its conditions are not confirmed.
- **Outdoor signs (Charter s. 58.1, in force 2025-06-01):** a trademark or enterprise name in another language on a sign visible from outside must be accompanied by French terms, such as a generic term, a description of the products or services, or a slogan, and French must be markedly predominant. Miller Thomson notes there is no transition period for signs.

**Still open:**

1. **Section numbers.** Sources place the provisions around ss. 27.6 to 27.10 of r. 9, but give different numbers.
2. **Character size.** The repealed r. 11 also required French characters to be at least twice as large. Fasken says the final text measures *space* (the draft had referred to the inscriptions themselves). One commentary still describes a characters-twice-as-large condition. The checker treats character height under 2:1 as "needs review" rather than a flag until this is settled.
3. **Billboards of 16 m² or more** visible from a public highway, other than on the business's premises, may have to be French only. This came only from search snippets and an older consolidation. Low confidence: confirm or remove QC-SGN-004.
4. A Tribunal administratif du Québec decision (Groupe Swatch v. OQLF, Oct. 2025) set aside an OQLF order to add French to a building sign showing a registered mark. Check how far it reaches.

**How the rules use this:** QC-SGN-002 (2:1 space test, deterministic from measurements; needs review without them), QC-SGN-003 (outdoor trademark, always review), QC-SGN-004 (billboard, review), QC-SGN-006 (event and dynamic-sign exceptions, review).

Sources: [Fasken, June 2024](https://www.fasken.com/en/knowledge/2024/06/nouveau-reglement-sur-la-langue-du-commerce-et-des-affaires) · [BLG, signs, Oct. 2024](https://www.blg.com/en/insights/2024/10/the-language-of-commerce-and-business-in-quebec-public-signs-posters-commercial-advertising) · [Miller Thomson](https://www.millerthomson.com/en/insights/marketing-advertising-and-product-compliance/charter-french-language-quebec-publication-final-regulation-respecting-language-commerce-and-business/) · [CanLII, C-11, r. 11 (repealed)](https://www.canlii.org/fr/qc/legis/regl/rlrq-c-c-11-r-11/derniere/rlrq-c-c-11-r-11.html) · [CanLII, C-11, r. 9](https://www.canlii.org/en/qc/laws/regu/cqlr-c-c-11-r-9/latest/cqlr-c-c-11-r-9.html) · [Éducaloi](https://educaloi.qc.ca/en/capsules/language-laws-and-doing-business-in-quebec/) · [Smart & Biggar on Swatch](https://www.smartbiggar.ca/insights/publication/a-decision-to-watch-groupe-swatch-v-office-québécois-de-la-langue-française)

---

## OQ-2. The exception list for product inscriptions

**Answer, from secondary sources.** A product's inscriptions may be in another language only in these cases:

| Exception (id in rules) | Conditions as reported | Confidence |
|---|---|---|
| `export-only` | Product intended only for markets outside Québec | Medium |
| `transport-container` | Inscription on a container used for interprovincial or international transport of goods | Medium |
| `trade-fair` | Product from outside Québec, not yet marketed in Québec, shown at a convention, conference, fair or exhibition | Medium |
| `cultural-educational` | Book, magazine, publication, disc, film, tape, non-promotional greeting card, appointment book or calendar whose content is in another language or has no language content | Medium |
| `specialized-outside-qc` | Product from outside Québec for medical, pharmaceutical or scientific use, with conditions (French on the wrapping or an accompanying document; availability of a French equivalent) | **Low** |
| `firm-name-outside-qc` | Name of an enterprise established only outside Québec | Medium |

**Trademarks (Charter s. 51.1 and r. 9, in force 2025-06-01).** A recognized trademark may appear only in another language if no corresponding French version is registered. **Generic or descriptive terms in the mark must also appear in French** on the product or on something permanently attached to it.

- **Registered vs unregistered: sources disagree.** Cassels, DLA Piper and BLG read "recognized trademark" as still including unregistered (common-law) marks. Gowling reads the 2025 change as limiting the exception to registered marks.
- **The Court of Québec decision** you cited, which held that unregistered marks qualify, appears from search results to predate the 2025 changes. It may not settle the question for product inscriptions today.
- **Transition:** products manufactured before 2025-06-01 may be sold until **2027-06-01**. Miller Thomson adds a condition: no French version of the mark was registered as of 2024-06-26. DLA Piper states the 2027 date without that condition.

Your instruction stands: trademark cases go to human review and are never marked as failures. The checker also lists words inside the mark that look descriptive (for example "Cookies") unless their French form appears elsewhere on the label.

**Still open:** exact wording and section numbers; the full conditions for specialized products; whether there are other exceptions (for example safety inscriptions, which some sources say must always be in French); registered vs unregistered.

Sources: [BLG, products, Oct. 2024](https://www.blg.com/fr/insights/2024/10/the-regulation-respecting-the-language-of-commerce-and-business-in-quebec-markings-on-products) · [Cassels](https://cassels.com/insights/trademarks-in-quebec-new-regulations-offer-clarity-to-brand-owners/) · [Gowling WLG](https://gowlingwlg.com/en/insights-resources/articles/2022/bill-96-and-trademarks-what-you-need-to-know) · [DLA Piper, June 2025](https://www.dlapiper.com/en-us/insights/publications/2025/06/quebecs-language-laws-changed-this-week) · [Miller Thomson](https://www.millerthomson.com/en/insights/marketing-advertising-and-product-compliance/charter-french-language-quebec-publication-final-regulation-respecting-language-commerce-and-business/) · [McMillan, Court of Québec on unregistered marks](https://mcmillan.ca/insights/still-kicking-quebec-court-confirms-the-constitutionality-of-the-charter-of-the-french-language-clarifies-the-rule-of-marked-predominance-and-reiterates-the-exemptions-for-unregist/)

---

## OQ-3. Website rule: product pages vs general marketing

**Answer.** Both are treated the same. Section 52, as amended by Law 14, reads (as returned by search from the LégisQuébec consolidation; verify):

> Regardless of the medium used, catalogues, brochures, folders, commercial directories, order forms and any other documents of the same nature that are available to the public must be drawn up in French. No person may make such a document available to the public in a language other than French if the French version is not available on terms that are at least as favourable.

Section 52 does not name websites. The OQLF treats commercial content on a website or social media page as covered: an OQLF letter released under access to information says publishing a commercial publication online that is not in French, or whose French version is not equally accessible, is contrary to the law.

**So the split is not product page vs marketing page. It is by type of content:**

| Content on a site | Provision | How the checker handles it |
|---|---|---|
| Product pages, catalogue, marketing pages, order forms | s. 52 | Website context: QC-WEB-001 to 004 |
| Paid online ads (banners, sponsored posts) | s. 58, commercial advertising: markedly predominant if bilingual | Use the "Sign or ad" context |
| Label images shown on a product page | s. 51, product inscriptions | Use the "Product label" context |
| Online terms of sale or use | s. 55, contracts of adhesion: French first | QC-WEB-005 (review) |
| Invoices and receipts | s. 57 | Document context |

**Still open:** the OQLF's current published guidance on websites; whether a separate French URL with less content counts as "less favourable" (the checker only sees one page at a time); social media; the trademark exception on web pages; whether s. 52 reaches online sellers with no Québec establishment.

Sources: [OQLF letter, AI2425-197](https://www.oqlf.gouv.qc.ca/office/RDIPRP/demandes/AI2425-197_document.pdf) · [Éducaloi](https://educaloi.qc.ca/en/capsules/language-laws-and-doing-business-in-quebec/) · [Charter, LégisQuébec](https://www.legisquebec.gouv.qc.ca/en/document/cs/C-11)

---

## OQ-4. Can official OQLF terminology be reused?

**Answer.** Not in a paid product without permission.

- The OQLF publishes Grand dictionnaire terminologique (GDT) datasets on **Données Québec** (terminology records and officialized terms, CSV) under **CC BY-NC-SA 4.0**. *NC* forbids commercial use. *SA* would also force any derived term list to be shared under the same licence.
- For a commercial product, ask the OQLF for written permission or a separate licence.
- **Alternative:** TERMIUM Plus (Government of Canada, Translation Bureau) open data is under the **Open Government Licence – Canada**, which allows commercial use with attribution. It is downloadable as zipped CSV by subject. It is federal terminology, not OQLF-official, and should still be reviewed for Québec usage.
- The OQLF's standardized terms mainly bind the Administration rather than businesses (to confirm). The term check is a **detection aid** that spots English label words with no French counterpart. It is not a legal requirement to use particular words.

**What v1 does:** `rules/label-terms.json` is a short self-authored list (about 40 terms) with no GDT or TERMIUM content. It needs a French-speaking reviewer before launch.

Sources: [Données Québec, GDT datasets](https://www.donneesquebec.ca/recherche/dataset/donnees-linguistiques) · [TERMIUM Plus open data](https://open.canada.ca/data/en/dataset/94fc74d6-9b9a-4c2e-9c6c-45a5092453aa) · [Translation Bureau, language tools](https://www.canada.ca/en/translation-bureau/create-language-tools.html)

---

## Other points for counsel

1. **The product itself must be in French.** If the checker is sold to Québec businesses, its own interface, website and terms are subject to ss. 52, 52.1 and 55. v1's interface is English only. This blocks launch in Québec.
2. **Federal labelling rules are separate.** Prepackaged food sold in Canada also has federal bilingual-labelling requirements (CFIA). The checker does not test them. A cottage-food seller needs both.
3. **Contracts of adhesion (s. 55)** have exceptions that are not modelled (for example some contracts with parties outside Québec). QC-WEB-005 only sends contract-like text to review.
4. **Thresholds are heuristics.** The 1.25 (labels) and 1.15 (web and documents) length ratios, and the offer-parity checks, are practical tests, not legal ones. Tune them on the real fixtures.
