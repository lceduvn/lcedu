# SKILL: Vietnam National Exam Authoring & Auditing Standard (GDPT 2018)

## 1. OVERVIEW & LEGAL BASIS
This document establishes comprehensive standards for authoring, cognitive-level differentiation, and quality auditing of exams and assessments under the 2018 General Education Curriculum (GDPT 2018), applied consistently from semester exams and mock tests to the National High School Graduation Exam from 2025 onward.

---

## 2. GDPT 2018 EXAM FORMAT STRUCTURE

A standardized exam consists of up to 3 independent sections:

### Part I: Single-Choice Multiple Choice (Single Choice)
- **Format**: Each question has 4 options A, B, C, D; the candidate selects 1 single correct option.
- **Scoring**: Standardized at 0.25 points per question.
- **Authoring Requirements**:
  - The 3 distractors must be plausible, rooted in common student misconceptions when solving the problem.
  - The lengths of options A, B, C, D must be comparable; avoid making the correct option noticeably longer or more prominent.
  - Forbidden phrases (Vietnamese end-user exam text): `"Tất cả các đáp án trên"`, `"Cả A và B đều đúng"`, `"Không có đáp án nào"`.

### Part II: Multi-Part True / False (True / False Multi-part)
- **Format**: Each question has 1 stimulus/context and 4 prompts corresponding to items a), b), c), d). The candidate selects `"Đúng"` or `"Sai"` for each item.
- **Progressive Scoring Rule (Mandatory per MOET)**:
  - **1 correct item**: **0.1 points**.
  - **2 correct items**: **0.25 points**.
  - **3 correct items**: **0.5 points**.
  - **All 4 correct items**: **1.0 point**.
- **Authoring Requirements**:
  - Items a, b, c, d must be independent or follow a progressive cognitive sequence from recall to logical deduction, without one item revealing the answer to another.
  - The explanation must detail the truth/falsity of each item individually.

### Part III: Short-Answer Questions (Short Answer)
- **Format**: Candidates have no suggested options and must calculate and enter a numeric answer into the answer box.
- **Answer Rules**:
  - Maximum **4 characters** (including minus sign `-` and decimal point `.`).
  - Valid examples: `12`, `-3.5`, `0.75`, `100`.
  - Do not use fractions written as $a/b$ unless the prompt specifically asks for an integer part or numerator.
- **Scoring**: Standardized at 0.25 or 0.5 points per question depending on the subject.

---

## 3. 4-LEVEL COGNITIVE MATRIX
1. **Recall / Recognition (NB - 40%)**:
   - Reproduce basic knowledge, definitions, theorems, and formulas.
   - Does not require complex mathematical transformations or reasoning.
2. **Comprehension (TH - 30%)**:
   - Explain, distinguish, compare, or directly apply a single formula to solve a familiar problem.
3. **Application (VD - 20%)**:
   - Apply cross-topic knowledge, combining 2 or more calculation/reasoning steps in a real-world context or a new math/physics/chemistry/biology model.
4. **High-Level Application (VDC - 10%)**:
   - Requires creative thinking, advanced algorithms, in-depth parameter discussion, interdisciplinary problems, or challenging real-world modeling.

---

## 4. TECHNICAL & PRESENTATION STANDARDS

### 4.1. Math & Science Formulas (LaTeX / KaTeX)
- Wrap all variables, exponents, and formulas in `$` delimiters: `$x$`, `$f(x) = ax^2 + bx + c$`, `$\frac{a}{b}$`, `$\sqrt{x}$`.
- Use `$$...$$` for centered block formulas.
- Angle notation: `$\widehat{ABC}$`; vector notation: `$\vec{v}$` or `$\overrightarrow{AB}$`.
- Set notation: `$\mathbb{R}$`, `$\mathbb{N}^*$`.
- Never use blurry screenshots as a substitute for math formulas that can be typeset in LaTeX.

### 4.2. Vietnamese Language & Pedagogical Orthography (End-User Exam Content)
- Follow Vietnamese orthography rules: place tone marks on the main vowel (`hoà` or `hòa` consistently throughout the exam, preferring `hòa`).
- Standard punctuation: period at the end of sentences, space after commas/periods.
- Do not use arbitrary abbreviations in official exam text (e.g., avoid `pt`, `hpt`, `đk`, `bpt`).

---

## 5. AUDITING CRITERIA & SCORING RUBRIC (100 POINTS)

The AI Auditing Board and Admins independently evaluate each question on a 100-point scale under the core principle: **KNOWLEDGE AND ANSWERS ARE THE SOUL OF THE EXAM — SEVERELY PENALIZE KNOWLEDGE ERRORS**.

### 5.1. Score Breakdown (100-Point Scale)
- **70 POINTS: CONTENT QUALITY, SCIENTIFIC ACCURACY & ANSWER KEY (CORE PRINCIPLE)**:
  - Scientific accuracy with zero errors in theoretical principles, laws, formulas, or data.
  - Uniqueness and absolute accuracy of the answer key (Part I has exactly 1 correct option; Part II has clear True/False for all 4 items; Part III has exact numeric accuracy).
  - Coherent problem statement with sufficient givens, no unreasonable trickery, and no internal contradictions.
  - Scientific, step-by-step pedagogical explanation.
- **30 POINTS: FORMATTING, SPELLING, FORMULA RENDERING & MINOR ERRORS**:
  - **15 points**: Math, Physics, Chemistry formula rendering (KaTeX / LaTeX) with no broken symbols, proper `$` delimiters, and clean display.
  - **10 points**: Pedagogical Vietnamese language and spelling, complete sentence structure, no careless abbreviations.
  - **5 points**: Layout, cognitive matrix classification, and other minor display issues.

---

### 5.2. SEVERE PENALTY RULES FOR KNOWLEDGE ERRORS (DISQUALIFICATION & PENALTY RULES)

> [!CAUTION]
> **ZERO-TOLERANCE KNOWLEDGE PRINCIPLE**:
> Regardless of how well-formatted an exam is, if it contains scientific knowledge errors or an incorrect answer key, it has zero educational value. When a knowledge error or answer key discrepancy is detected, the Auditing AI and Board **MUST APPLY SEVERE PENALTIES**, immediately dropping the score below 80 points (or rejecting immediately) so the exam **CANNOT PASS AUDITING** until the teacher thoroughly fixes it.

#### Major Penalty Table:
| Error Category | Violation Severity | Point Deduction | Audit Outcome |
| :--- | :--- | :---: | :--- |
| **Incorrect scientific knowledge** | Wrong definition, wrong formula, flawed physics/chemistry/math principle, or problem with no solution treated as having one | **-40 to -60 pts / error** | **IMMEDIATE FAIL** (Score drops below 60) |
| **Incorrect answer key** | • Wrong answer key selected<br>• Part I has 2 correct options or 0 correct options<br>• Part II misidentifies True/False for items a, b, c, d<br>• Part III has wrong numeric calculation | **-35 to -50 pts / error** | **IMMEDIATE FAIL** (Cannot reach 80 pts) |
| **Contradictory or underspecified prompt** | Conflicting givens or missing key assumptions making the problem unsolvable | **-30 to -45 pts / error** | **AUDIT FAILED** |
| **PDF & Answer Sheet mismatch** | Answer sheet question numbering or answers do not match the source PDF | **-40 to -60 pts / error** | **AUDIT FAILED** |
| **Missing or careless explanation** | Missing pedagogical explanation, superficial text, or wrong intermediate steps | **-20 to -30 pts / error** | Significantly lowers overall score |
| **Minor formatting, spelling, or KaTeX issues** | Missing `$` delimiter, 1-2 typos, minor display glitches | **-2 to -5 pts / error** | Deducted within the 30-pt formatting cap; does not auto-fail if knowledge is sound |

---

### 5.3. Classification & Publishing Approval Conditions:
- **80 to 100 points: PASSED (APPROVED FOR PUBLISHING)**.
  - **Prerequisite**: **100% OF QUESTIONS MUST HAVE ZERO KNOWLEDGE ERRORS**.
  - If an exam contains any knowledge error or wrong answer key, its maximum allowed score must remain below 75 points (never reaching 80 points).
  - Once it scores $\ge 80$ points and has a valid digital hash signature, the exam is eligible for publishing to the public Exam Portal (`/exam`).
- **Below 80 points: REJECTED / ACTION REQUIRED**.
  - The system automatically locks publishing/uploading.
  - The teacher must review the Audit Report, inspect each knowledge error flagged by the AI, edit the questions, or use **"Thẩm định lại các câu đã sửa"** until all knowledge errors are resolved and the score reaches 80 or above.

---

## 6. AUDITING WORKFLOW FOR PDF EXAMS
When an exam is attached as a PDF file with an Answer Sheet:
1. **Question Count Check**: The number of questions on the answer sheet must exactly match the number of questions in the PDF.
2. **Content Alignment Check**: Each question on the answer sheet must correspond to the exact question in the PDF.
3. **Answer Key Verification**: The AI reads the problem in the PDF and independently solves it to verify that the teacher's selected answer on the sheet is accurate.
4. **Explanation Check**: Ensure every question has a complete pedagogical explanation.
