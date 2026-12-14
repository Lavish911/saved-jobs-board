# Internship board

Search the eight fictional internships by title, company or location. Select
**Save** to add a job to **Saved jobs** on the same page. Search only filters
the main list. **Remove** takes a job off the saved list and enables **Save**
again.

## Run and test

Use Node.js 20 or newer. There are no packages to install.

- Run `npm start` from the folder containing `package.json`. Open [localhost:3000](http://localhost:3000).
- Run `npm test` in another terminal. The tests use Node's built-in runner,
  temporary files and local HTTP servers on free ports. They leave your saves alone.

To check the feature, save **Frontend Developer Intern** in Pune and search for
`remote`. The four remote jobs should appear alongside the saved Pune job.
Reload the page, remove the Pune job, then reload again. The list should be empty
if you started with no saves.

## API

| Request | Result |
| --- | --- |
| `GET /api/saved` | `200` with full job records in save order, initially `[]` |
| `POST /api/saved` with `{"jobId":"j2"}` | Returns the job with `201` on first save or `200` if already saved |
| `DELETE /api/saved/j2` | `204` with no body, including repeat removals of a known job |

An unknown job ID returns `404` with `{"error":"Job not found"}`. Invalid JSON
and missing, blank or non-string IDs return `400`. Bodies over 4 KB return `413`.

## Design and next step

The server creates `saved.json` on the first save. It stores only IDs, so a
stipend change in `jobs.json` also appears in saved jobs. A set prevents
duplicates. The server queues updates so two simultaneous saves cannot
overwrite each other, then replaces the file in one rename.

This version has one shared list for one server process. Before opening it to
multiple students, I would give each student a private list and test that one
student cannot read or change another student's saves.

## Tool use

OpenAI Codex wrote the saved-jobs API, file storage, interface changes, new
tests and this README. The changes reuse the starter's job data, search
functions and original tests. Codex also ran the tests and checked the page
in a browser, then adjusted the mobile search field and keyboard focus after removal.
