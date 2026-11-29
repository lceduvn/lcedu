---
description: Development standards and structure for the Eduspace Quiz system
---

# Eduspace Quiz Development Standards

This document guides AI assistants on how to maintain and develop the EduSpace system.

## 1. Project Structure
- **`template.html`**: Main UI file. Contains all processing logic, CSS, and UI. Do not split unless specifically requested, to ensure portability.
- **`data.js`**: Data file specific to each quiz set. Contains `window.quizData`.
- **`nd-navbar.js`**: Shared script for the site-wide navigation bar.

## 2. "Append-Only, Never Delete" Principle (Backward Compatibility)
- **NEVER** remove legacy data reading or processing paths.
- When new logic is required (e.g., a new scoring method), write new handling code and keep a fallback for older quizzes using the legacy structure.
- Use `if (config.new_feature)` checks to isolate new logic.

## 3. Exam Layout Configuration (THPT-QG Mode)
The system supports flexible configuration in `data.js` -> `config.examLayout`:
- `count`: Number of questions drawn from each type.
- `pointsPerQ`: Points per question (divided equally).
- `totalPoints`: Total points for that section (automatically divided equally based on `count`).
- **`pointsList`**: (New) Allows specifying exact points for each question based on its order in `data.js`.
  - Supports positive index: `"0": 0.75` (Question 1 in data).
  - Supports negative index: `"-1": 0.5` (Last question in data).
  - Points are assigned to questions **before shuffling**, ensuring points always stay attached to the question content even if its position in the exam changes.

## 4. UI/UX & Aesthetics
- Use **Tailwind CSS** combined with custom classes (`glass-card`, `pill-shape`, `bg-blob`).
- Prioritize a premium look: subtle gradients, large border radii (`2xl`, `3xl`), and glassmorphism (`backdrop-blur`).
- **Responsive**: Must work seamlessly on both Mobile and Desktop.
- Key interactive buttons must include `hover:scale` or `active:scale` effects.

## 5. Local History Feature
- History data is stored in `localStorage` under the key `eduspace_history`.
- When re-displaying a result from history (Review), use `reviewAttempt(h)` to hijack the result screen without affecting the current quiz flow.

## 6. AI & Math Notes
- Always support **MathJax/KaTeX** and **Marked.js** for rendering mathematical formulas and Markdown.
- Integrate the Gemini API for essay grading and question explanations.

---
// turbo-all
