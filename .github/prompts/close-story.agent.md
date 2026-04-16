---
agent: 'agent'
description: 'Close a completed story: update its status, move it to stories/done/, and tick the ROADMAP checkbox'
tools: ['edit/editFiles', 'search/codebase', 'search']
---

# Close Story Agent

Story to close: **${input:StoryFile}** (e.g. `STORY-001-redo-stack.md`)

## Steps

1. **Read the story**
   - Open `stories/open/${input:StoryFile}`.
   - Confirm its status is `in-progress`. If it is `open`, ask the user to confirm before closing.

2. **Update the story file**
   - Change the `status:` frontmatter field to `done`.
   - Add a `closed:` field with today's date in `YYYY-MM-DD` format.

3. **Move the file**
   - Move `stories/open/${input:StoryFile}` → `stories/done/${input:StoryFile}`.

4. **Tick the ROADMAP checkbox**
   - Open `docs/ROADMAP.md`.
   - Find the line(s) that correspond to this story's title or goal.
   - Change `- [ ]` to `- [x]` for each matching item.
   - If no match is found, note it in the output — do not guess.

5. **Update status.md**
   - Open `docs/status.md`.
   - If this story's title appears as the current active focus, update that section to reflect it is complete.

6. **Summary**
   - Show a concise summary of every file changed and what was changed.
   - Do NOT run `git commit` — leave that to the user.

---

## Output Format

```
## Story Closed: <id> — <title>

Changes made:
- stories/open/<file> → stories/done/<file>  (status: done, closed: YYYY-MM-DD)
- docs/ROADMAP.md: ticked checkbox for "<text>"
- docs/status.md: updated current focus  (or: no change needed)

No commit made. Review the diff and commit when ready.
```
