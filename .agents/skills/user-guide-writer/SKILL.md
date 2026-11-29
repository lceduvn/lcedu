---
name: user-guide-writer
description: Writes end‑user manuals step‑by‑step with format approval before each section, verifies UI flows in the browser, annotates screenshots with numbered callout boxes, and exports the final manual as a .docx file.
---

# User Guide Writer Skill

## Purpose
The skill assists in producing professional end‑user documentation for LC Edu applications. It follows a strict **approval‑per‑section** workflow, validates UI flows in a real browser, annotates screenshots with numbered callouts, and compiles the result into a `.docx` manual.

## Core Workflow
1. **Section Proposal** – For each section the skill proposes a brief outline, expected screenshots, and four presentation format options (step list, table, bullet list, custom). It pauses and asks the user to choose a format or provide additional guidance.
2. **Source Review** – After the user selects a format, the skill:
   - Scans relevant source files (routes, pages, components) to extract feature descriptions.
   - Opens the application in the browser sub‑agent, navigates to the required UI flow, waits until all loading indicators disappear, and captures screenshots.
3. **Screenshot Annotation** – Using a Python `Pillow` script, the skill draws clear bounding boxes around interactive elements and adds sequential numbers matching the step order.
4. **Document Generation** – The skill builds a `.docx` file with `python‑docx`:
   - Inserts a heading for the section.
   - Adds the annotated images.
   - Writes the text using the user‑approved format.
   - Saves the document after each completed section to avoid data loss.
5. **Review Loop** – Once a section is written, the skill presents the generated content (text preview and rendered image) and asks the user to confirm or request edits before proceeding to the next section.

## Detailed Steps
| Step | Action | Tool / Script |
|------|--------|----------------|
| 1 | Propose section outline and format options | Internal logic, user prompt |
| 2 | Wait for user format selection | N/A |
| 3 | Gather source information | `grep`/`search` in the codebase |
| 4 | Launch browser sub‑agent to perform UI flow | `/browser` sub‑agent |
| 5 | Ensure page is fully loaded (no spinners, skeletons) | Wait for element disappearance |
| 6 | Capture screenshot(s) | Browser sub‑agent `screenshot`
| 7 | Annotate screenshots with numbered callouts | Python `annotate_screenshots.py`
| 8 | Append section to `.docx` | Python `docx_builder.py`
| 9 | Show preview to user & ask for confirmation | Text + image links |
|10| On approval, commit file and move to next section | Save & repeat |

## Supporting Scripts
- **annotate_screenshots.py** – Draws a semi‑transparent rectangle around each target element and overlays a bold number.
- **docx_builder.py** – Creates/updates `docs/huong-dan-su-dung.docx`, inserts headings, images, and formatted text based on the chosen style.

Both scripts are stored under `tools/user_guide_writer/` and are invoked from the skill using standard `python` commands (run inside the project sandbox).

## Compliance Notes
- All user‑facing text is written in plain language, avoiding internal component names, code identifiers, or backend terminology.
- The skill never writes a full section without explicit user approval, satisfying the **Cơ chế Cổng Xác Nhận** requirement.
- Screenshots are taken only after the UI reports a stable state, respecting the **Bước 1 – Khảo sát mã nguồn & Thao tác trình duyệt** guidelines.
- The generated `.docx` file is placed at `docs/huong-dan-su-dung.docx` within the repository, ready for further review or deployment.

## Usage Example
```
invoke_subagent {
  TypeName: "skill",
  Role: "User Guide Writer",
  Prompt: "Create the user manual for the Exam page.",
  Model: "inherit",
  Workspace: "inherit"
}
```
The sub‑agent will start the interactive workflow described above.
