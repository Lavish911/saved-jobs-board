# Internship board

Search eight fictional internships by title, company or location. **Save** adds
a job to **Saved jobs** on the same page. **Remove** takes it off the list.
**Undo** saves the last removed job again, even when a search hides its card.
It stays available until the next save, removal or page reload.

## Run and test

Use Node.js 20 or newer. There are no packages to install.

- Run `npm start` in the project folder and open [localhost:3000](http://localhost:3000).
- Run `npm test` in another terminal. Node's built-in tests use temporary files
  and local servers, so your saved jobs stay intact.

**Quick check** — Save **Frontend Developer Intern** in Pune and search for
`remote`. Four results should appear, with the Pune job still saved. Remove it,
select **Undo** and reload. The Pune job should appear once in **Saved jobs**.

## API

| Request | Result |
| --- | --- |
| `GET /api/saved` | `200` with full job records, newest save first, initially `[]` |
| `POST /api/saved` with `{"jobId":"j2"}` | Returns the job with `201` on first save or `200` if already saved |
| `DELETE /api/saved/j2` | `204` with no body, including repeat removals of a known job |

An unknown job ID returns `404` with `{"error":"Job not found"}`. Invalid JSON
and missing, blank or non-string IDs return `400`. Bodies over 4 KB return `413`.

## Design and next step

The server stores only IDs in `saved.json`, so a stipend change in `jobs.json`
also appears in saved jobs. A set prevents duplicates. Queuing file updates
keeps simultaneous saves from overwriting each other.

One server process shares one list. Next, I would give each student a private
list and test that other students cannot read or change it.

## My contribution and tool use

I chose newest-first ordering. Saving A, B, then A again shows **B, A**
because a retry leaves the order alone. Removing A and using **Undo** counts
as a new save, so A returns to the top.

I used OpenAI Codex to implement the API, JSON storage and page controls,
write and run the tests.
